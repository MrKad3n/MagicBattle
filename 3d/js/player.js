// The wizard: a jointed 3D rig (blue hat and robe with gold trim, as in the 2D game), movement, dash, guard / parry,
// and melee driven by the 2D game's own weapon sets (window.MELEE_WEAPONS: frame data, damage, knockback, poses).
import * as THREE from 'three';
import { G, Plane2D, clamp, lerp, damp, dampAngle, angDiff, rand, collideWorld, TAU, ARENA_R } from './core.js';
import { buildWeapon } from './weapons.js';
import { PAL } from './fx.js';
import { makeRigged, socket } from './rig.js';

const MAT = {
	robe: new THREE.MeshStandardMaterial({ color: 0x2c58b0, roughness: 0.75 }),
	robeDark: new THREE.MeshStandardMaterial({ color: 0x1d3c84, roughness: 0.8, side: THREE.DoubleSide }),
	gold: new THREE.MeshStandardMaterial({ color: 0xf0b93a, metalness: 0.75, roughness: 0.35 }),
	skin: new THREE.MeshStandardMaterial({ color: 0xf0c8a0, roughness: 0.7 }),
	hair: new THREE.MeshStandardMaterial({ color: 0x6a4024, roughness: 0.9 }),
	boot: new THREE.MeshStandardMaterial({ color: 0x5a3520, roughness: 0.85 }),
	pants: new THREE.MeshStandardMaterial({ color: 0x1a2f66, roughness: 0.85 }),
	gem: new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffa020, emissiveIntensity: 1.6, roughness: 0.3 })
};
function mesh(geo, mat, x, y, z){ const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; }
function pivot(parent, x, y, z){ const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }

const NEUTRAL = { lean: 0, head: 0, armF: 0.2, armB: 0.1, legF: 0, legB: 0, sword: 0, crouch: 0 };
const FX_ARC = { arc: 1.2, spin: 3.2, cleave: 1.5, overhead: 0.7, upper: 0.8, thrust: 0.42, vault: 1.0, wide: 1.6 };
const MELEE_PX = 24;       // 2D melee px per world unit

export class Player {
	constructor(scene){
		this.isPlayer = true;
		this.pos = new THREE.Vector3(0, 0, 12); this.vel = new THREE.Vector3(); this.kb = new THREE.Vector3();
		this.yaw = Math.PI; this.radius = 0.42; this.height = 1.8;
		this.maxHp = 1000; this.hp = 1000; this.maxMana = 1500; this.mana = 1500;
		this.slowT = 0; this.stunT = 0; this.dead = false; this.iT = 0; this.flashT = 0;
		this.onGround = true; this.dashT = 0; this.dashCd = 0; this.sinceDash = 9; this.dashDir = new THREE.Vector3();
		this.guard = false; this.guardT = 0; this.castT = 0; this.aimFaceT = 0; this.runT = 0;
		this.atk = null; this.combo = 0; this.comboT = 0; this.buffer = null; this.chainHits = 0; this.heldT = 0;
		this.weaponId = 'sword'; this.speedMul = 1; this.dmgMul = 1;
		this.e2 = new Plane2D(this);
		this.pose = { lean: 0, twist: 0, head: 0, aR: 0, aRz: 0.1, eR: 0.3, aL: 0, aLz: 0.1, eL: 0.3, lR: 0, kR: 0, lL: 0, kL: 0, crouch: 0, wep: 0, bob: 0 };
		this.build(scene);
		this.trail = G.fx.trail('#e7eef8', 16);
		this.setWeapon('sword');
	}

	/* the Higgsfield wizard model, rigged in rig.js (T-pose: arms out along ±X, legs down) */
	buildSkinned(r, scene){
		this.skinned = true; this.rig = r;
		const root = this.root = new THREE.Group(); scene.add(root); root.add(r.group);
		const B = r.bones, j = this.j = {};
		j.pelvis = B.hips; j.spine = B.spine; j.head = B.head; j.armR = B.armR; j.foreR = B.foreR; j.armL = B.armL; j.foreL = B.foreL;
		j.legR = B.legR; j.shinR = B.shinR; j.legL = B.legL; j.shinL = B.shinL;
		this.hipRestY = B.hips.position.y;
		// hand frames at the wrists, turned so "down the arm" is -Y as on the code-built rig
		j.wristR = B.handR; j.wristL = B.handL; j.fingR = B.fingR; j.fingL = B.fingL;
		// The mesh was made palms-forward. Turned a quarter about the forearm, a hanging hand faces the thigh with the
		// thumb forward, so a grip runs thumb-ward through the closed fist. The mounts sit in the fist and undo that turn,
		// which leaves them in the same frame the attack poses were written for ("down the arm" is -Y, forward is +Z).
		const TW = Math.PI / 2;
		j.handR = socket(r, 'handR', -0.452, 0.165, 0.046); j.handR.quaternion.setFromEuler(new THREE.Euler(-TW, 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)));
		j.handL = socket(r, 'handL', 0.452, 0.165, 0.046); j.handL.quaternion.setFromEuler(new THREE.Euler(-TW, 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)));
		this.grip = { tR: TW, tL: TW, cR: 1.7, cL: 0.5 };
		j.wep = pivot(j.handR, 0, 0, 0); j.wepOff = pivot(j.handL, 0, 0, 0);
		this.handGlow = new THREE.PointLight(0x7fd6ff, 0, 6, 2); j.handL.add(this.handGlow);
	}
	build(scene){
		const r = makeRigged('wizard');
		if(r){ this.buildSkinned(r, scene); return; }
		const root = this.root = new THREE.Group(); scene.add(root);
		const j = this.j = {};
		j.pelvis = pivot(root, 0, 0.86, 0);
		// legs
		const leg = (sx) => {
			const hip = pivot(j.pelvis, sx * 0.11, 0, 0);
			hip.add(mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), MAT.pants, 0, -0.2, 0));
			const knee = pivot(hip, 0, -0.42, 0);
			knee.add(mesh(new THREE.CapsuleGeometry(0.066, 0.24, 4, 8), MAT.pants, 0, -0.16, 0));
			knee.add(mesh(new THREE.BoxGeometry(0.15, 0.2, 0.2), MAT.boot, 0, -0.32, 0.0));
			knee.add(mesh(new THREE.BoxGeometry(0.14, 0.1, 0.3), MAT.boot, 0, -0.39, 0.06));
			knee.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.05), MAT.gold, 0, -0.27, 0.1));
			return { hip, knee };
		};
		const lr = leg(-1), ll = leg(1); j.legR = lr.hip; j.shinR = lr.knee; j.legL = ll.hip; j.shinL = ll.knee;
		// the robe's skirt: open at the front, gold hem
		const pts = [[0.2, 0], [0.24, -0.12], [0.3, -0.34], [0.36, -0.55], [0.38, -0.6]].map(p => new THREE.Vector2(p[0], p[1]));
		j.skirt = pivot(j.pelvis, 0, 0.06, 0);
		const sk = mesh(new THREE.LatheGeometry(pts, 20, Math.PI * 0.62, Math.PI * 1.76), MAT.robeDark); j.skirt.add(sk);
		const hem = mesh(new THREE.TorusGeometry(0.37, 0.018, 6, 24, Math.PI * 1.76), MAT.gold, 0, -0.58, 0); hem.rotation.set(Math.PI / 2, 0, Math.PI * 0.62 - Math.PI / 2 + Math.PI * 0.5); j.skirt.add(hem);
		// torso
		j.spine = pivot(j.pelvis, 0, 0.05, 0);
		j.spine.add(mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.5, 14), MAT.robe, 0, 0.27, 0));
		j.spine.add(mesh(new THREE.SphereGeometry(0.235, 14, 10, 0, TAU, 0, Math.PI / 2), MAT.robe, 0, 0.5, 0));
		j.spine.add(mesh(new THREE.BoxGeometry(0.05, 0.5, 0.02), MAT.gold, 0, 0.3, 0.215));
		j.spine.add(mesh(new THREE.TorusGeometry(0.212, 0.022, 6, 20), MAT.gold, 0, 0.04, 0)).rotation.x = Math.PI / 2;
		j.spine.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), MAT.gem, 0, 0.5, 0.22));
		j.spine.add(mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 16), MAT.gold, 0, 0.62, 0)).rotation.x = Math.PI / 2;
		// head, hair, hat
		j.head = pivot(j.spine, 0, 0.7, 0);
		j.head.add(mesh(new THREE.SphereGeometry(0.17, 16, 12), MAT.skin, 0, 0.12, 0));
		const hair = mesh(new THREE.SphereGeometry(0.185, 14, 10, 0, TAU, 0, Math.PI * 0.62), MAT.hair, 0, 0.13, -0.025); hair.rotation.x = -0.35; j.head.add(hair);
		for(let i = 0; i < 5; i++){ const t = mesh(new THREE.ConeGeometry(0.05, 0.16, 5), MAT.hair, (i - 2) * 0.07, 0.1, -0.17); t.rotation.x = -2.2; j.head.add(t); }
		j.hat = pivot(j.head, 0, 0.23, 0); j.hat.rotation.x = -0.12;
		const brim = mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.03, 24), MAT.robe); j.hat.add(brim);
		j.hat.add(mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 16), MAT.robe, 0, 0.14, 0));
		j.hat.add(mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.06, 16), MAT.gold, 0, 0.05, 0));
		j.hat.add(mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), MAT.gold, 0, 0.05, 0.225));
		j.hatTip = pivot(j.hat, 0, 0.27, 0); j.hatTip.rotation.x = -0.5;
		j.hatTip.add(mesh(new THREE.ConeGeometry(0.13, 0.4, 14), MAT.robe, 0, 0.19, 0));
		// arms
		const arm = (sx) => {
			const sh = pivot(j.spine, sx * 0.27, 0.56, 0);
			sh.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), MAT.robe));
			sh.add(mesh(new THREE.CapsuleGeometry(0.07, 0.2, 4, 8), MAT.robe, 0, -0.17, 0));
			const el = pivot(sh, 0, -0.32, 0);
			el.add(mesh(new THREE.CylinderGeometry(0.066, 0.1, 0.28, 10), MAT.robe, 0, -0.13, 0));
			el.add(mesh(new THREE.TorusGeometry(0.098, 0.016, 6, 14), MAT.gold, 0, -0.27, 0)).rotation.x = Math.PI / 2;
			el.add(mesh(new THREE.SphereGeometry(0.062, 10, 8), MAT.skin, 0, -0.32, 0));
			const hand = pivot(el, 0, -0.33, 0);
			return { sh, el, hand };
		};
		const ar = arm(-1), al = arm(1);
		j.armR = ar.sh; j.foreR = ar.el; j.handR = ar.hand; j.armL = al.sh; j.foreL = al.el; j.handL = al.hand;
		j.wep = pivot(j.handR, 0, 0, 0); j.wepOff = pivot(j.handL, 0, 0, 0);
		// the casting hand's glow
		this.handGlow = new THREE.PointLight(0x7fd6ff, 0, 6, 2); j.handL.add(this.handGlow);
	}

	setWeapon(id){
		const W = window.MELEE_WEAPONS && window.MELEE_WEAPONS.weapons[id];
		if(!W) return;
		this.weaponId = id; this.weapon = W;
		const j = this.j;
		j.wep.clear(); j.wepOff.clear();
		const b = buildWeapon(W.style);
		j.wep.add(b.group); this.wepLen = b.len;
		// on the model's hand the grip (not the guard) sits in the fist, and a blade's edge — not its flat — faces down
		if(this.skinned){ const long = b.len > 1.2 && W.style !== 'sword' && W.style !== 'greatsword'; for(const q of [b.group, b.off]){ if(!q) continue; q.position.y = long ? 0 : 0.085; q.rotation.y = Math.PI / 2; } }
		this.hasOff = !!b.off;
		if(b.off){ j.wepOff.add(b.off); j.wepOff.rotation.x = this.skinned ? 1.5 : 1.25; }
		this.trail.setColor(W.fxColor || '#ffffff');
		this.atk = null; this.combo = 0;
	}

	handPos(out){ return this.j.handL.getWorldPosition(out); }
	forward(out){ return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

	/* ------------------------------------------------------------- melee */
	/* kind: 'light' | 'hold' | 'low' | 'launch' | 'special' */
	requestAttack(kind){
		if(this.dead || this.stunT > 0) return;
		if(this.atk){
			const a = this.atk, m = a.move, f = a.t * 60;
			if(f < m.startup + m.active * 0.5) return;            // too early to buffer
			this.buffer = kind; return;
		}
		this.startAttack(kind);
	}
	pickMove(kind){
		const mv = this.weapon.moves, air = !this.onGround;
		if(kind === 'special') return mv.special;
		if(air){
			if(kind === 'launch') return mv.up;
			if(kind === 'low') return mv.down;
			return (this.lastMove === 'nair' && this.comboT > 0 && mv.nair2) ? mv.nair2 : mv.nair;
		}
		if(kind === 'launch') return mv.launcher;
		if(kind === 'low') return mv.heavy;
		if(kind === 'hold') return mv.hold;
		if(this.sinceDash < 0.3 && mv.dash) return mv.dash;
		if(this.comboT > 0 && this.lastMove === 'g1' && mv.g2) return mv.g2;
		if(this.comboT > 0 && this.lastMove === 'g2' && mv.g3) return mv.g3;
		return mv.g1;
	}
	startAttack(kind){
		const move = this.pickMove(kind);
		if(!move) return;
		if(move.id === 'g1') this.chainHits = 0;
		// face the cursor
		const dx = G.aim.x - this.pos.x, dz = G.aim.z - this.pos.z;
		if(dx * dx + dz * dz > 0.04) this.yaw = Math.atan2(dx, dz);
		this.atk = { move, t: 0, hit: new Set(), landed: false, hopped: false, waved: false, pulseAt: 0, sign: (move.poses.strike.armF - move.poses.windup.armF) >= 0 ? 1 : -1 };
		this.lastMove = move.id; this.buffer = null; this.guard = false; this.aimFaceT = 0;
	}
	meleeReach(move){
		const hb = move.hitbox || {};
		return clamp(((hb.ox || 30) + (hb.w || 60) / 2) / MELEE_PX + 0.45, 1.5, 6.5);
	}
	updateAttack(dt){
		const a = this.atk, m = a.move;
		a.t += dt;
		const f = a.t * 60, su = m.startup, ac = m.active, re = m.recovery + (a.landed ? 0 : (m.missRecovery || 0));
		const fw = this.forward(_f);
		// motion
		if(f < su + ac){
			const lunge = (m.lunge || 0) * 1.5 * (f < su ? 0.45 : 1);
			if(this.onGround || m.aerial){ this.vel.x = fw.x * lunge; this.vel.z = fw.z * lunge; }
		} else { this.vel.x *= 0.8; this.vel.z *= 0.8; }
		if(f >= su && !a.hopped){
			a.hopped = true;
			if(m.hop){ this.vel.y = -m.hop.y * 0.62; this.onGround = false; this.vel.x += fw.x * m.hop.x * 0.3; this.vel.z += fw.z * m.hop.x * 0.3; }
			if(m.plunge && !this.onGround) this.vel.y = -m.plunge * 1.7;
			G.fx.glow(this.pos.x + fw.x, this.pos.y + 1.1, this.pos.z + fw.z, { life: 0.1, size: 1.0, size2: 1.8, color: new THREE.Color(this.weapon.fxColor || '#fff'), alpha: 0.1, drag: 0 });
		}
		// the blow
		if(f >= su && f < su + ac){
			if(m.pulses){ const n = Math.floor((f - su) / (m.pulseEvery || 3)); if(n > a.pulseAt){ a.pulseAt = n; a.hit.clear(); } }
			this.meleeHits(a, m);
			this.j.handR.getWorldPosition(_h); _t.set(0, this.wepLen, 0); this.j.wep.localToWorld(_t);
			this.trail.push(_h, _t);
		}
		// a plunge's shockwave where you land
		if(m.wave && !a.waved && this.onGround && f >= su && (m.plunge || f >= su + ac * 0.6)){
			a.waved = true;
			const r = m.wave.r / MELEE_PX + 0.8;
			G.fx.ring(this.pos.x, this.pos.z, 0.4, r, 0.4, this.weapon.fxColor || '#fff'); G.fx.shake(0.4);
			for(let i = 0; i < 14; i++){ const an = rand(0, TAU); G.fx.puff(this.pos.x + Math.cos(an) * r * 0.6, 0.2, this.pos.z + Math.sin(an) * r * 0.6, { vx: Math.cos(an) * 3, vy: 1.2, vz: Math.sin(an) * 3, life: 0.8, size: 0.6, size2: 1.8, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.4 }); }
			for(const e of G.enemies){ if(e.dead || a.hit.has(e) && false) continue; if(Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius < r && e.pos.y < 2.5) e.hurt(m.damage * (m.wave.mul || 0.5) * this.dmgMul, { melee: true, kx: 6, ky: -5, from: this }); }
		}
		// chain / end
		const cancelAt = su + ac + Math.min(re, m.cancel || re) * 0.55;
		if(this.buffer && f >= cancelAt && m.canAttackCancel !== false){ const k = this.buffer; this.comboT = 0.5; this.atk = null; this.startAttack(k); return; }
		if(f >= su + ac + re){
			this.atk = null; this.comboT = 0.42;
			if(this.buffer){ const k = this.buffer; this.startAttack(k); }
			else if(this.heldT > 0.32 && this.weapon.moves.hold && this.onGround){ this.heldT = -99; this.startAttack('hold'); }
		}
	}
	meleeHits(a, m){
		const reach = this.meleeReach(m), arc = FX_ARC[m.fx] || 1.1, tall = (m.type === 'launcher' || m.aerial) ? 5.5 : 3.4;
		for(const e of G.enemies){
			if(e.dead || a.hit.has(e)) continue;
			const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) - e.radius;
			if(d > reach) continue;
			const dy = e.pos.y - this.pos.y;
			if(dy > tall || dy + e.height < -1.2) continue;
			if(d > 0.3 && Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) > arc) continue;
			a.hit.add(e); a.landed = true;
			let dmg = m.damage * this.dmgMul, crit = false;
			if(m.ender && this.chainHits >= 2){ dmg *= 1.5; crit = true; }
			if(m.id === 'dash' && this.perfectT > 0){ dmg *= 1.5; crit = true; }
			if(m.id === 'g1' || m.id === 'g2') this.chainHits++;
			e.hurt(dmg, { melee: true, kx: m.knockback.x, ky: m.knockback.y, from: this, crit, stun: m.hitstun, color: crit ? '#ffe066' : '#ffffff' });
			G.hitstop = Math.max(G.hitstop, Math.min(0.12, (m.hitstop || 2) / 60));
			G.fx.shake(0.08 + (m.hitstop || 2) * 0.03);
			G.fx.burst(e.pos.x - dx * 0.2, e.pos.y + e.height * 0.55, e.pos.z - dz * 0.2, this.weapon.fxColor || '#ffffff', crit ? 22 : 12, crit ? 11 : 7);
			if(G.magic) G.magic.onWeaponHit(e, m);
		}
		// weapon vs enemy shots: a swing cuts small fire out of the air
		for(const s of G.shots){
			if(s.dead || s.unblockable) continue;
			const dx = s.pos.x - this.pos.x, dz = s.pos.z - this.pos.z, d = Math.hypot(dx, dz);
			if(d < reach && Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) < arc && Math.abs(s.pos.y - this.pos.y - 1) < 2.5){ s.dead = true; G.fx.burst(s.pos.x, s.pos.y, s.pos.z, '#ffb04a', 8, 6); }
		}
	}

	/* ------------------------------------------------------------- damage */
	hurt(dmg, info){
		info = info || {};
		if(this.dead || G.opts.god) return false;
		if(this.iT > 0){ if(this.dashT > 0 && !this._pd){ this._pd = true; this.perfectT = 1.2; G.ui.toast('Perfect dodge'); G.timeScale = 0.35; setTimeout(() => { G.timeScale = 1; }, 220); } return false; }
		if(this.guard && !info.unblockable){
			if(this.guardT < 0.22){
				G.fx.burst(this.pos.x, this.pos.y + 1.1, this.pos.z, '#bfe8ff', 20, 10); G.fx.ring(this.pos.x, this.pos.z, 0.3, 3, 0.3, '#bfe8ff'); G.fx.shake(0.3);
				G.ui.toast('Parry!'); this.perfectT = 1.2; G.hitstop = 0.1;
				if(info.from && info.from.stagger) info.from.stagger(1.1);
				if(info.shot){ info.shot.reflect(this); }
				return false;
			}
			dmg *= 0.3;
		}
		this.hp -= dmg; this.flashT = 0.18; this.iT = Math.max(this.iT, 0.25);
		G.fx.number(_h.set(this.pos.x, this.pos.y + 2.1, this.pos.z), '-' + Math.round(dmg), '#ff6b5e');
		G.fx.shake(Math.min(0.6, 0.15 + dmg / 400));
		if(info.kb){ this.kb.x += info.kb.x; this.kb.z += info.kb.z; if(info.kb.y){ this.vel.y = info.kb.y; this.onGround = false; } }
		if(info.burn) this.burnT = Math.max(this.burnT || 0, info.burn);
		if(!this.guard) this.atk = this.atk && this.atk.move.armor ? this.atk : null;
		if(this.hp <= 0){ this.hp = 0; this.dead = true; this.atk = null; G.ui.showDead(true); }
		return true;
	}
	respawn(){ this.hp = this.maxHp; this.mana = this.maxMana; this.dead = false; this.pos.set(0, 0, 12); this.vel.set(0, 0, 0); this.kb.set(0, 0, 0); this.iT = 1.5; this.burnT = 0; G.ui.showDead(false); }

	/* ------------------------------------------------------------- update */
	update(dt){
		const inp = G.input, K = inp.keys;
		this.iT -= dt; this.flashT -= dt; this.comboT -= dt; this.castT -= dt; this.aimFaceT -= dt; this.dashCd -= dt; this.sinceDash += dt;
		this.perfectT = (this.perfectT || 0) - dt;
		if(this.slowT > 0) this.slowT -= dt; if(this.stunT > 0) this.stunT -= dt;
		if(inp.attackHeld) this.heldT += dt; else this.heldT = 0;
		if(this.burnT > 0){ this.burnT -= dt; this._bt = (this._bt || 0) + dt; if(this._bt > 0.5){ this._bt = 0; this.hp = Math.max(1, this.hp - 12); G.fx.number(_h.set(this.pos.x, this.pos.y + 2, this.pos.z), '-12', '#ff8a3d'); } if(Math.random() < 0.5) G.fx.fire(this.pos.x, this.pos.y + rand(0.4, 1.4), this.pos.z, 1, 0.6, { smoke: false }); }
		if(!G.opts.infiniteMana) this.mana = Math.min(this.maxMana, this.mana + 40 * dt); else this.mana = this.maxMana;

		const ctl = !this.dead && this.stunT <= 0;
		// input direction relative to the camera
		let ix = 0, iz = 0;
		if(ctl){ if(K.has('KeyW')) iz += 1; if(K.has('KeyS')) iz -= 1; if(K.has('KeyD')) ix += 1; if(K.has('KeyA')) ix -= 1; }
		const cy = G.camYaw, fx = -Math.sin(cy), fz = -Math.cos(cy), rx = -fz, rz = fx;
		let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
		const ml = Math.hypot(mx, mz); if(ml > 0){ mx /= ml; mz /= ml; }
		this.guard = ctl && K.has('KeyQ') && !this.atk && this.onGround && this.dashT <= 0;
		this.guardT = this.guard ? this.guardT + dt : 0;

		// dash
		if(ctl && inp.pressed.has('ShiftLeft') && this.dashCd <= 0){
			const fw = this.forward(_f);
			this.dashDir.set(ml ? mx : fw.x, 0, ml ? mz : fw.z);
			this.dashT = 0.2; this.dashCd = 0.55; this.iT = Math.max(this.iT, 0.3); this.sinceDash = 0; this._pd = false; this.atk = null;
			this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z);
		}
		if(this.atk) this.updateAttack(dt);
		const speed = 7.6 * this.speedMul * (this.slowT > 0 ? 0.55 : 1) * (this.guard ? 0.35 : 1);
		if(this.dashT > 0){
			this.dashT -= dt; this.vel.x = this.dashDir.x * 19; this.vel.z = this.dashDir.z * 19;
			G.fx.glow(this.pos.x, this.pos.y + rand(0.3, 1.5), this.pos.z, { life: 0.3, size: 0.9, size2: 0.1, color: PAL.raw, color2: PAL.raw2, alpha: 0.5, drag: 0 });
		} else if(!this.atk){
			const acc = this.onGround ? 14 : 5;
			this.vel.x = damp(this.vel.x, mx * speed, acc, dt); this.vel.z = damp(this.vel.z, mz * speed, acc, dt);
			if(ml && this.aimFaceT <= 0) this.yaw = dampAngle(this.yaw, Math.atan2(mx, mz), 14, dt);
			else if(this.aimFaceT > 0){ const dx = G.aim.x - this.pos.x, dz = G.aim.z - this.pos.z; if(dx * dx + dz * dz > 0.04) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 22, dt); }
		}
		// jump + gravity
		if(ctl && inp.pressed.has('Space') && this.onGround && !(this.atk && this.atk.move.canJumpCancel === false)){ this.vel.y = 10.5; this.onGround = false; if(this.atk) this.atk = null; }
		if(!this.onGround) this.vel.y -= 27 * dt;
		this.pos.x += (this.vel.x + this.kb.x) * dt; this.pos.z += (this.vel.z + this.kb.z) * dt; this.pos.y += this.vel.y * dt;
		this.kb.multiplyScalar(Math.max(0, 1 - 6 * dt));
		// the engine pushes the wizard through e2.vx / vy (px per frame)
		if(this.e2.vx || this.e2.vy){ this.kb.x += this.e2.vx * 2; this.kb.z += this.e2.vy * 2; this.e2.vx = this.e2.vy = 0; }
		if(this.pos.y <= 0){ if(!this.onGround && this.vel.y < -6) for(let i = 0; i < 5; i++) G.fx.puff(this.pos.x + rand(-0.3, 0.3), 0.1, this.pos.z + rand(-0.3, 0.3), { vx: rand(-1.5, 1.5), vy: 0.6, vz: rand(-1.5, 1.5), life: 0.6, size: 0.4, size2: 1.1, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.3 }); this.pos.y = 0; this.vel.y = 0; this.onGround = true; }
		// bodies are solid: you cannot walk (or lunge) through a foe, only dash through
		if(this.dashT <= 0) for(const e of G.enemies){
			if(e.dead || e.untargetable || e.pos.y > this.pos.y + 1.6 || this.pos.y > e.pos.y + e.height) continue;
			const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz), min = this.radius + e.radius * 0.85;
			if(d < min && d > 1e-4){ this.pos.x = e.pos.x + dx / d * min; this.pos.z = e.pos.z + dz / d * min; }
		}
		collideWorld(this.pos, this.radius);

		this.animate(dt, Math.hypot(this.vel.x, this.vel.z), ml > 0);
	}

	animate(dt, spd, moving){
		const P = this.pose, j = this.j, t = G.time;
		let T = { lean: 0.03 + Math.sin(t * 1.8) * 0.015, twist: 0, head: 0, aR: 0.18, aRz: 0.14, eR: 0.5, aL: 0.08, aLz: 0.12, eL: 0.25, lR: 0, kR: 0, lL: 0, kL: 0, crouch: 0, wep: 0, bob: Math.sin(t * 1.8) * 0.012 };
		let rate = 16;
		if(this.dead){ T.lean = -1.35; T.aR = -0.6; T.aL = -0.8; T.aRz = 0.8; T.aLz = 0.8; T.crouch = 0.62; T.lR = 0.3; rate = 5; }
		else if(this.atk){
			const a = this.atk, m = a.move, f = a.t * 60, su = m.startup, ac = m.active, re = m.recovery, ps = m.poses;
			let A, B, k;
			if(f < su){ A = NEUTRAL; B = ps.windup; k = f / su; k = 1 - (1 - k) * (1 - k); }
			else if(f < su + ac){ A = ps.windup; B = ps.strike; k = Math.min(1, (f - su) / (ac * 0.55)); k = Math.sqrt(k); }
			else { k = (f - su - ac) / Math.max(1, re); if(k < 0.5){ A = ps.strike; B = ps.follow; k *= 2; } else { A = ps.follow; B = NEUTRAL; k = (k - 0.5) * 2; } }
			const L = (n) => lerp(A[n] || 0, B[n] || 0, k);
			const sweep = (FX_ARC[m.fx] || 1) > 1 ? 1 : 0.35;
			const tw = f < su ? -1 * (f / su) : (f < su + ac ? lerp(-1, 1, Math.min(1, (f - su) / (ac * 0.55))) : lerp(1, 0, Math.min(1, (f - su - ac) / Math.max(1, re))));
			T.lean = L('lean') * 0.8; T.head = L('head'); T.aR = L('armF'); T.aL = L('armB') * 0.7; T.lR = L('legF') * 0.8; T.lL = L('legB') * 0.8;
			T.kR = Math.max(0, -T.lR) * 0.8 + 0.15; T.kL = Math.max(0, -T.lL) * 0.8 + 0.15;
			T.wep = L('sword') * 1.2; T.crouch = L('crouch') / 30; T.eR = 0.25; T.aRz = 0.25 + 0.5 * sweep * Math.abs(tw);
			T.twist = tw * a.sign * 0.95 * sweep; if(m.fx === 'spin') T.twist = (f - su) / Math.max(1, ac) * TAU * (f >= su && f < su + ac ? 1 : 0);
			if(m.fx === 'thrust'){ T.eR = f < su ? 1.3 : 0.05; T.aR = f < su ? 0.6 : 1.45; T.aRz = 0.05; }
			rate = 34;
		}
		else if(this.dashT > 0){ T.lean = 0.75; T.aR = -0.9; T.aL = -0.9; T.lR = 0.5; T.lL = -0.7; T.kL = 0.9; T.crouch = 0.12; rate = 30; }
		else if(!this.onGround){ const up = this.vel.y > 0; T.lR = up ? 0.7 : 0.25; T.kR = up ? 1.1 : 0.4; T.lL = up ? -0.2 : -0.35; T.kL = 0.35; T.aR = -0.5; T.aL = -0.7; T.aRz = 0.5; T.aLz = 0.6; T.lean = up ? 0.1 : -0.05; }
		else if(this.guard){ T.aR = 1.25; T.eR = 1.5; T.aRz = -0.45; T.wep = -1.5; T.aL = 0.7; T.eL = 1.3; T.lean = 0.12; T.crouch = 0.08; T.lR = 0.3; T.lL = -0.3; rate = 26; }
		else if(spd > 0.6 && moving){
			this.runT += dt * (5.2 + spd * 0.75);
			const s = Math.sin(this.runT), c = Math.cos(this.runT);
			T.lR = s * 0.95; T.lL = -s * 0.95; T.kR = Math.max(0, c) * 1.25 + 0.1; T.kL = Math.max(0, -c) * 1.25 + 0.1;
			T.aR = -s * 0.45 + 0.25; T.aL = s * 0.7; T.eR = 0.7; T.eL = 0.6; T.lean = 0.2; T.bob = Math.abs(c) * 0.07; T.twist = s * 0.1; rate = 26;
		}
		if(!this.dead && !this.atk && this.castT > 0){ T.aL = 1.45 + clamp(this.castPitch || 0, -0.6, 1.2); T.eL = 0.15; T.aLz = 0.05; T.twist = (T.twist || 0) - 0.35; T.lean += 0.08; rate = 30; }
		for(const k in T) P[k] = damp(P[k], T[k], rate, dt);
		// apply
		this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
		if(this.skinned){
			j.pelvis.position.y = this.hipRestY - P.crouch + P.bob;
			j.spine.rotation.set(P.lean, P.twist, 0);
			j.head.rotation.set(P.head - P.lean * 0.5, -P.twist * 0.5, 0);
			// arms hang a little clear of the coat so the wide sleeves do not fold into the body
			j.armR.rotation.set(-P.aR, 0, Math.PI / 2 - P.aRz - 0.22); j.foreR.rotation.y = P.eR;
			j.armL.rotation.set(-P.aL, 0, -(Math.PI / 2 - P.aLz - 0.22)); j.foreL.rotation.y = -P.eL;
			// hands: the sword hand stays closed round the grip; the off hand is relaxed, closed on a second weapon,
			// and opens palm-out toward the target while casting
			const G_ = this.grip, casting = !this.dead && !this.atk && this.castT > 0, off = this.hasOff;
			G_.cR = damp(G_.cR, 1.75, 20, dt); G_.cL = damp(G_.cL, casting ? 0.12 : off ? 1.75 : 0.55, 18, dt);
			G_.tL = damp(G_.tL, casting ? 2.5 : Math.PI / 2, 16, dt);
			j.wristR.rotation.set(G_.tR, 0, 0); j.wristL.rotation.set(G_.tL, 0, casting ? 0.5 : 0);
			j.fingR.rotation.y = G_.cR; j.fingL.rotation.y = -G_.cL;
			j.legR.rotation.x = -P.lR; j.shinR.rotation.x = P.kR; j.legL.rotation.x = -P.lL; j.shinL.rotation.x = P.kL;
			j.wep.rotation.x = 1.5 + P.wep;
			this.handGlow.intensity = damp(this.handGlow.intensity, this.castT > 0 ? 5 : 0, 12, dt);
			const fl2 = this.flashT > 0 ? 1 : 0;
			if(fl2 !== this._fl){ this._fl = fl2; this.rig.mat.emissive.setRGB(fl2 * 0.7, fl2 * 0.1, fl2 * 0.08); }
			this.root.visible = !(this.iT > 0 && this.dashT <= 0 && !this.dead && Math.floor(t * 20) % 2 === 0 && this.flashT <= 0 && this.iT < 1.5 && this.iT > 0.3);
			return;
		}
		j.pelvis.position.y = 0.86 - P.crouch + P.bob;
		j.spine.rotation.set(P.lean, P.twist, 0);
		j.head.rotation.set(P.head - P.lean * 0.5, -P.twist * 0.5, 0);
		j.armR.rotation.set(-P.aR, 0, -P.aRz); j.foreR.rotation.x = -P.eR;
		j.armL.rotation.set(-P.aL, 0, P.aLz); j.foreL.rotation.x = -P.eL;
		j.legR.rotation.x = -P.lR; j.shinR.rotation.x = P.kR; j.legL.rotation.x = -P.lL; j.shinL.rotation.x = P.kL;
		j.wep.rotation.x = 1.25 + P.wep;
		j.skirt.rotation.x = clamp(-spd * 0.035, -0.4, 0) + P.lean * 0.4;
		j.hatTip.rotation.x = -0.5 - spd * 0.03 + Math.sin(t * 3) * 0.04; j.hatTip.rotation.z = Math.sin(t * 2.3) * 0.06;
		this.handGlow.intensity = damp(this.handGlow.intensity, this.castT > 0 ? 5 : 0, 12, dt);
		const fl = this.flashT > 0 ? 1 : 0;
		if(fl !== this._fl){ this._fl = fl; for(const k of ['robe', 'robeDark', 'skin']) MAT[k].emissive.setRGB(fl * 0.9, fl * 0.15, fl * 0.1); }
		this.root.visible = !(this.iT > 0 && this.dashT <= 0 && !this.dead && Math.floor(t * 20) % 2 === 0 && this.flashT <= 0 && this.iT < 1.5 && this.iT > 0.3);
	}
}
const _f = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3();
