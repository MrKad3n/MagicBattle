/*
 * TECHNIQUE TIERS — what a technique becomes at power 10 (enhanced) and 25 (its purest form).
 * -------------------------------------------------------------------------
 * Power 1…10 is the technique exactly as it always was. Energy carries its technique power (b.tp, magic-engine.js);
 * power 10+ is reached with Technique Points (+5 max power per point, 25 at 4) or pushed there by Transmutation.
 * Every number keeps growing from 10 to 25 (magic-techniques.js: capS); this file adds what changes in KIND:
 *
 *            power 10 (enhanced)                                 power 25 (purest)
 *  Heat      blue flame · longer burn · cuts healing              white-violet plasma · melts constructs · burn spreads
 *  Cold      deep frost · chills (freezes) much faster            absolute zero · freezes what it touches, bolts too
 *  Light     prism: faster, more bounces, splits on reflection    a white laser: near-instant, pierces, blinds
 *  Absorb    a darkening orb that drains bolts it nears           a black hole of light that blinds all around it
 *  Gravity   a deeper well that lifts enemies off their feet       a singularity: crushes, swallows bolts
 *  Repel     a force bubble that turns bolts away                 detonation waves that blast everything outward
 *  Kinetic   sonic boom on every hit                              a railgun: max speed, pierces, a shockwave trail
 *  Decel     heavy: hits slow hard                                stasis: stops enemies and bolts in place
 *  Spatial   wider, longer rifts that draw energy in              a fold: what is at one side is swapped to the other
 *  Surface   tougher, longer surfaces                             a mirror wall: bolts come back doubled
 *  Construct iron: twice as tough                                 adamant: six times as tough, reflects bolts
 *  Dismantle faster                                               disintegrates a construct at once
 *  Anti-Magic erases faster                                       a null zone: no magic or bolt can exist near it
 * Anti-Magic gets its tiers only from your own points — transmutation never touches it.
 */
(function(root){
	'use strict';
	const ME = root.MagicEngine;
	if(!ME || !ME.Techniques || !ME.tierOf) return;
	const TQ = ME.Techniques;
	const TAU = Math.PI * 2;
	const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

	/* ------------------------------------------------------------------ the look: a tier tint recolours everything the technique draws */
	const PAL = {
		thermal:      [[{ core: '#eaf6ff', mid: '#3d8bff', outer: '#1a3dff' }, { core: '#ffffff', mid: '#d9b0ff', outer: '#8a3dff' }],     // heat 10 / 25
		               [{ core: '#ffffff', mid: '#4fc6ff', outer: '#1f5fd6' }, { core: '#ffffff', mid: '#eef8ff', outer: '#9fd4ff' }]],    // cold 10 / 25
		light:        [[{ core: '#ffffff', mid: '#fff2a0', outer: '#ff8ae0' }, { core: '#ffffff', mid: '#ffffff', outer: '#cfeeff' }],
		               [{ core: '#7a5aaa', mid: '#3a1f5a', outer: '#120820' }, { core: '#2a1a3a', mid: '#0e0618', outer: '#6a2aa0' }]],
		gravity:      [[{ core: '#e0c8ff', mid: '#6a2ad0', outer: '#2a0a6a' }, { core: '#ffffff', mid: '#1a0628', outer: '#b08cff' }],
		               [{ core: '#ffffff', mid: '#8ae6ff', outer: '#2a8ad0' }, { core: '#ffffff', mid: '#ffe6a0', outer: '#ff9a3a' }]],
		kinetic:      [[{ core: '#ffffff', mid: '#ffc23d', outer: '#ff6a00' }, { core: '#ffffff', mid: '#9af0ff', outer: '#2ab0ff' }],
		               [{ core: '#d8e0ff', mid: '#6a7aa0', outer: '#2a3450' }, { core: '#ffffff', mid: '#6af0d0', outer: '#1a8a7a' }]],
		spatial:      [[{ core: '#ffffff', mid: '#a06aff', outer: '#4a1ad0' }, { core: '#ffffff', mid: '#ff6ae0', outer: '#6a0aa0' }],
		               [{ core: '#ffffff', mid: '#8ae0ff', outer: '#2a6ad0' }, { core: '#ffffff', mid: '#e8f8ff', outer: '#8ab8d8' }]],
		construction: [[{ core: '#e8e8f0', mid: '#8a90a0', outer: '#3a4050' }, { core: '#ffffff', mid: '#7af0ff', outer: '#2a8ab0' }],
		               [{ core: '#ffd0a0', mid: '#ff8a3a', outer: '#a03a10' }, { core: '#ffffff', mid: '#ffd06a', outer: '#ff4a1a' }]],
		antimagic:    [[{ core: '#ffffff', mid: '#c8c8d8', outer: '#4a4a6a' }, { core: '#ffffff', mid: '#f4f4ff', outer: '#9a9ab8' }],
		               [{ core: '#ffffff', mid: '#9ad0c0', outer: '#2a6a5a' }, { core: '#ffffff', mid: '#e0fff4', outer: '#7ab8a8' }]],
	};
	function tintTick(b, id, s){
		const tier = ME.tierOf(b, id);
		if(b.tint && !b._tierTint) return;               // a Colour rune's tint wins
		const P = PAL[id] && tier ? PAL[id][s < 0 ? 1 : 0][tier - 1] : null;
		if(P){ b.tint = P; b._tierTint = true; }
		else if(b._tierTint){ b.tint = null; b._tierTint = false; }
	}

	/* ------------------------------------------------------------------ helpers */
	const W_ = (T) => T.W;
	function foreignNear(T, x, y, r){ const out = []; for(const p of T.foreign()){ if(!p || p.dead || p._dead) continue; if(Math.hypot(p.x - x, p.y - y) < r + Math.max(p.width || 8, p.height || 8) * 0.5) out.push(p); } return out; }
	function enemiesNear(T, x, y, r){ const out = []; for(const e of T.enemies){ if(!e || e.dead || (e.hp != null && e.hp <= 0)) continue; const c = T.center(e); if(Math.hypot(c.x - x, c.y - y) < r) out.push(e); } return out; }
	function wave(T, x, y, r0, r1, col){ T.ring(x, y, r0, r1, 18, col); }

	/* ------------------------------------------------------------------ each technique's tier behaviours */
	const TIER = {
		thermal: {
			tick(T, b, s, tier){
				if(s > 0 && tier >= 2){
					// white-hot plasma melts any construct that is not yours
					const W = W_(T), R = T.radius(b);
					if(W.constructsIn) for(const c of W.constructsIn(b.x - R - 10, b.y - R - 10, R * 2 + 20, R * 2 + 20)) if(c.ownerId !== b.ownerId && W.damageConstruct) W.damageConstruct(c, 1.6 * Math.abs(s) * T.f, 'fire');
				}
				if(s < 0 && tier >= 2){
					// absolute zero: bolts it touches freeze solid in the air
					for(const p of foreignNear(T, b.x, b.y, T.radius(b) + 30)){ if(p._azT) continue; p._azT = 1; T.modForeign(p, 'freeze', 1, 3); p.color = '#e8f8ff'; p.color2 = '#ffffff'; p._efxEl = 'ice'; }
				}
			},
			onHit(T, b, s, e, info, tier){
				const P = T.power(b);
				if(s > 0){
					T.status(e, 'burn', P * 0.02 * Math.abs(s), 2.5 + tier * 1.5);     // a longer burn
					e._healCut = T.time + 6 + tier * 2;                                      // and its wounds will not close
					if(tier >= 2){ info.mult *= 1.3; for(const o of enemiesNear(T, info.x, info.y, 150)) if(o !== e) T.status(o, 'burn', P * 0.025 * Math.abs(s), 3); wave(T, info.x, info.y, 10, 150, '#d9b0ff'); }
				} else {
					T.status(e, 'chill', 0.6 * tier, 2);                                     // freezes far faster
					if(tier >= 2){ T.status(e, 'chill', 3, 3); wave(T, info.x, info.y, 10, 110, '#ffffff'); }
				}
			}
		},
		light: {
			tick(T, b, s, tier){
				const sp = Math.hypot(b.vx, b.vy);
				if(s > 0){
					// faster; at 25 a near-instant laser
					const want = tier >= 2 ? ME.CONFIG.maxSpeed * 0.95 : Math.min(ME.CONFIG.maxSpeed * 0.75, sp * 1.02);
					if(sp > 0.5 && sp < want){ const k = Math.min(want / sp, tier >= 2 ? 1.25 : 1.02); b.vx *= k; b.vy *= k; }
					// prism: on each reflection it splits (once per piece)
					const bn = b._bounces || 0;
					if(tier >= 1 && bn > (b._tierBn || 0) && !b._prism && sp > 1){ b._tierBn = bn; prismSplit(T, b); }
				} else {
					// absorption drains the bolts it passes; at 25 it blinds everything around it
					for(const p of foreignNear(T, b.x, b.y, T.radius(b) + 60 + tier * 30)) if(p.power > 1) p.power = Math.max(1, p.power * (1 - 0.01 * tier * T.f));
					if(tier >= 2 && T.every(b, 'bhole', 0.5)) for(const e of enemiesNear(T, b.x, b.y, 220)) T.status(e, 'dazzle', 1, 1.2);
				}
			},
			onHit(T, b, s, e, info, tier){
				if(s > 0 && tier >= 2){ info.keep = true; info.cost = 0.08; T.status(e, 'dazzle', 1, 2.5); }
				else if(s > 0) T.status(e, 'dazzle', 0.6, 1.4);
			}
		},
		gravity: {
			tick(T, b, s, tier){
				const R = T.radius(b);
				if(s > 0){
					if(T.every(b, 'lift', 0.25)) for(const e of enemiesNear(T, b.x, b.y, R + 160 + 60 * tier)){ const c = T.center(e), dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1; T.impulse(e, dx / d * 1.2 * tier, -2 * tier, { soft: true }); }
					if(tier >= 2){
						for(const p of foreignNear(T, b.x, b.y, R * 2.5)){ T.removeForeign(p); T.ring(p.x, p.y, 4, 20, 10, '#b08cff'); }      // swallowed
						if(T.every(b, 'crush', 0.25)) for(const e of enemiesNear(T, b.x, b.y, R * 1.8)) T.damage(e, 2 + T.power(b) * 0.04, { kind: 'gravity' }, b);
					}
				} else {
					for(const p of foreignNear(T, b.x, b.y, R * 2 + 30 * tier)){ const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, vn = (p.vx * dx + p.vy * dy) / d; if(vn < 0){ p.vx -= 2 * vn * dx / d; p.vy -= 2 * vn * dy / d; } }      // a force bubble
					if(tier >= 2 && T.every(b, 'deton', 1.4)){
						for(const e of enemiesNear(T, b.x, b.y, 240)){ const c = T.center(e), dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 1; T.knock(e, dx / d * 14, -6, 16); T.damage(e, 6 + T.power(b) * 0.05, { kind: 'gravity' }, b); }
						wave(T, b.x, b.y, R, 240, '#ffe6a0'); wave(T, b.x, b.y, R, 200, '#ff9a3a');
					}
				}
			}
		},
		kinetic: {
			tick(T, b, s, tier){
				if(s > 0 && tier >= 2){
					const sp = Math.hypot(b.vx, b.vy), want = ME.CONFIG.maxSpeed * 0.95;
					if(sp > 0.5 && sp < want){ const k = Math.min(want / sp, 1.2); b.vx *= k; b.vy *= k; }
					if(T.every(b, 'trail', 0.08)) for(const e of enemiesNear(T, b.x, b.y, 70)) T.knock(e, b.vx * 0.6, -4, 10);
				}
				if(s < 0 && tier >= 2){
					// stasis: everything near it stops
					const R = T.radius(b) + 80;
					for(const p of foreignNear(T, b.x, b.y, R)) T.modForeign(p, 'freeze', 1, 0.3);
					if(T.every(b, 'stasis', 0.3)) for(const e of enemiesNear(T, b.x, b.y, R)) T.status(e, 'slowed', 1, 0.6);
				}
			},
			onHit(T, b, s, e, info, tier){
				if(s > 0){
					// a sonic boom where it lands
					for(const o of enemiesNear(T, info.x, info.y, 90 + 40 * tier)){ const c = T.center(o), dx = c.x - info.x, d = Math.abs(dx) || 1; T.knock(o, dx / d * (6 + 4 * tier), -4, 12); if(o !== e) T.damage(o, 3 + T.power(b) * 0.03 * tier, { kind: 'kinetic' }, b); }
					wave(T, info.x, info.y, 8, 90 + 40 * tier, '#fff2a0');
					if(tier >= 2){ info.keep = true; info.cost = 0.1; info.mult *= 1.25; }      // the railgun goes through
				} else {
					T.status(e, 'slowed', 0.7 + 0.3 * (tier - 1), 2.5 + tier);
				}
			}
		},
		spatial: {
			tick(T, b, s, tier){
				const sp = b.spatial; if(!sp) return;
				if(!b._tierGrow || b._tierGrow < tier){
					// bigger / tougher and longer lasting, once per step up
					const k = tier >= 2 ? 1.7 : 1.35;
					if(sp.kind === 'portal' && sp.r){ sp.r *= k / (b._tierK || 1); b.formRadius = sp.r; }
					if(sp.kind === 'surface' && sp.half){ sp.half *= k / (b._tierK || 1); }
					if(sp.end) sp.end += (sp.end - T.time) * 0.5;
					b._tierGrow = tier; b._tierK = k;
				}
				if(sp.kind === 'portal'){
					// draws your loose energy toward it
					for(const o of T.nearBodies(b.x, b.y, sp.r * 4, b)) if(o.ownerId === b.ownerId && !o.spatial && !o.anchored){ const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1; o.vx += dx / d * 0.08 * T.f; o.vy += dy / d * 0.08 * T.f; }
					if(tier >= 2 && sp.x1 != null && T.every(b, 'fold', 0.7)){
						// the fold: what stands at one side is put at the other, both ways at once
						const A = enemiesNear(T, b.x, b.y, sp.r * 1.8), Bs = enemiesNear(T, sp.x1, sp.y1, sp.r * 1.8);
						for(const e of A) T.teleport(e, sp.x1, sp.y1);
						for(const e of Bs) T.teleport(e, b.x, b.y);
						for(const p of foreignNear(T, b.x, b.y, sp.r * 1.5)){ p.x = sp.x1; p.y = sp.y1; }
						if(A.length || Bs.length){ wave(T, b.x, b.y, 4, sp.r * 1.8, '#ff6ae0'); wave(T, sp.x1, sp.y1, 4, sp.r * 1.8, '#ff6ae0'); }
					}
				} else if(sp.kind === 'surface' && tier >= 2){
					// a mirror wall: bolts that meet it come back, doubled, as yours
					const ca = Math.cos(sp.ang || 0), sa = Math.sin(sp.ang || 0);
					for(const p of foreignNear(T, b.x, b.y, (sp.half || 40) + 30)){
						if(p._mirrored) continue;
						const dx = p.x - b.x, dy = p.y - b.y, along = dx * ca + dy * sa, across = -dx * sa + dy * ca;
						if(Math.abs(along) > (sp.half || 40) || Math.abs(across) > 26) continue;
						p._mirrored = true; p.vx = -p.vx; p.vy = -p.vy; p.power = Math.round((p.power || 10) * 2); T.turnForeign(p, 99);
						T.ring(p.x, p.y, 4, 30, 12, '#e8f8ff');
					}
				}
			}
		},
		antimagic: {
			tick(T, b, s, tier){
				if(s > 0 && tier >= 2){
					// a null zone: bolts near it cease to exist, other casters' energy is eaten
					const R = T.radius(b) + 90;
					for(const p of foreignNear(T, b.x, b.y, R)){ T.removeForeign(p); T.ring(p.x, p.y, 3, 18, 10, '#f4f4ff'); }
					for(const o of T.nearBodies(b.x, b.y, R, b)) if(o.ownerId !== b.ownerId && !o.foreign) T.antiMagic(b, o, 6 * T.f);
				}
			}
		},
	};
	// Light at 10: a reflection splits it into three
	function prismSplit(T, b){
		const W = W_(T); if(!W || W.bodies.length > 400 || b.amount < 6) return;
		const sp = Math.hypot(b.vx, b.vy), a0 = Math.atan2(b.vy, b.vx);
		b.amount /= 3; b._prism = true;
		for(const da of [-0.35, 0.35]){
			const c = Object.assign({}, b, { id: W.nextId++, vx: Math.cos(a0 + da) * sp, vy: Math.sin(a0 + da) * sp, tech: Object.assign({}, b.tech), tp: Object.assign({}, b.tp || {}), mem: Object.assign({}, b.mem || {}), _prism: true, _tmBy: null, tml: null, bond: null, bondsX: null, focus: b.focus });
			W.bodies.push(c);
		}
		T.ring(b.x, b.y, 4, 30, 12, '#ffffff');
	}

	/* ------------------------------------------------------------------ wrapping each technique */
	for(const id of Object.keys(TIER).concat(['construction'])){
		const d = TQ.get(id); if(!d || d._tiered) continue;
		d._tiered = true;
		const X = TIER[id] || {};
		const tick0 = d.tick, hit0 = d.onHit, apply0 = d.onApply, target0 = d.onTarget, draw0 = d.draw;
		d.tick = function(T, b, s){
			if(tick0) tick0.apply(this, arguments);
			tintTick(b, id, s);
			const tier = ME.tierOf(b, id);
			if(tier && X.tick && b.alive) X.tick(T, b, s, tier);
		};
		d.onHit = function(T, b, s, e, info){
			if(hit0) hit0.apply(this, arguments);
			const tier = ME.tierOf(b, id);
			if(!tier) return;
			if(X.onHit) X.onHit(T, b, s, e, info, tier);
			if(info && info.mult != null) info.mult *= 1 + 0.6 * ME.tierK(b, id);      // past 10 every technique hits harder: ×1.6 at 25
		};
		// the purest forms carry a visible corona around the energy
		d.draw = function(ctx, b, x, y, R, s, t, lod){
			if(draw0) draw0.apply(this, arguments);
			const tier = ME.tierOf(b, id); if(tier < 2 || lod || id === 'thermal' || id === 'light') return;      // fire, frost and light draw their own purest forms
			const P = PAL[id] ? PAL[id][s < 0 ? 1 : 0][1] : null; if(!P) return;
			ctx.save(); ctx.globalCompositeOperation = id === 'gravity' && s > 0 ? 'source-over' : 'lighter';
			const g = ctx.createRadialGradient(x, y, R * 0.6, x, y, R * 2.4);
			g.addColorStop(0, ME.hexA(P.mid, id === 'gravity' && s > 0 ? 0.6 : 0.35)); g.addColorStop(1, ME.hexA(P.outer, 0));
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 2.4, 0, TAU); ctx.fill();
			ctx.restore();
		};
		// Construction: iron at 10, adamant at 25 (tougher; adamant turns bolts back) · reverse 25 disintegrates at once
		if(id === 'construction'){
			if(apply0) d.onApply = function(T, b, s, ctx){
				const W = W_(T), n0 = W && W.constructs ? W.constructs.length : 0;
				const r = apply0.apply(this, arguments);
				const pw = Math.abs((ctx && ctx.power) || ME.tpOf(b, 'construction')), tier = pw >= 24.5 ? 2 : pw >= 9.5 ? 1 : 0;
				if(tier && W && W.constructs) for(let i = n0; i < W.constructs.length; i++){
					const c = W.constructs[i], k = tier >= 2 ? 6 : 2;
					if(c.maxIntegrity){ c.maxIntegrity *= k; c.integrity = (c.integrity || c.maxIntegrity / k) * k; }
					c.tier = tier; if(tier >= 2) c.adamant = true;
				}
				return r;
			};
			if(target0) d.onTarget = function(T, t, s, ctx){
				const pw = Math.abs((ctx && ctx.power) || 0);
				if(s < 0 && t && t.kind === 'construct' && t.ref && pw >= 24.5 && T.W && T.W.breakConstruct){
					if(t.ref.ownerId !== (ctx.api && ctx.api.owner && ctx.api.owner.id)) return 'Only your own constructs can be dismantled';
					T.W.breakConstruct(t.ref, 'disintegrated'); T.ring(t.ref.bx0 != null ? (t.ref.bx0 + t.ref.bx1) / 2 : 0, t.ref.by0 != null ? (t.ref.by0 + t.ref.by1) / 2 : 0, 6, 90, 18, '#ffd06a');
					return true;
				}
				return target0.apply(this, arguments);
			};
		}
	}

	/* ------------------------------------------------------------------ world: healing cut, adamant reflection */
	ME.registerWorldHook({ init(W){
		const up0 = W.update;
		W.update = function(dt, host){
			const r = up0.apply(this, arguments);
			try {
				const T = W.T, now = T ? T.time : 0;
				// burned by power-10 heat: healing gained is halved while the burn holds
				if(T) for(const e of T.enemies){
					if(!e) continue;
					if(e._healCut > now){ if(e._hpMemo != null && e.hp > e._hpMemo) e.hp = e._hpMemo + (e.hp - e._hpMemo) * 0.5; }
					e._hpMemo = e.hp;
				}
				// adamant constructs turn bolts back as yours
				if(T && W.constructs && W.constructs.length) for(const c of W.constructs){
					if(!c.alive || !c.adamant) continue;
					for(const p of T.foreign()){
						if(!p || p._adamant || p.x < c.bx0 - 10 || p.x > c.bx1 + 10 || p.y < c.by0 - 10 || p.y > c.by1 + 10) continue;
						if(!W.constructAt || !W.constructAt(p.x, p.y)) continue;
						p._adamant = true; p.vx = -p.vx; p.vy = -p.vy; T.turnForeign(p, 99); T.ring(p.x, p.y, 3, 26, 10, '#7af0ff');
					}
				}
			} catch(e){}
			return r;
		};
	} });

	root.MagicTiers = { PAL, TIER };
})(typeof window !== 'undefined' ? window : globalThis);
