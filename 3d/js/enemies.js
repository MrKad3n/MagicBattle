// Enemies: the shared actor base, enemy fire (shots and ground hazards), and the five Fire Dungeon enemies
// (Imp, Flame Serpent, Ember Mage, Magma Golem, Fire Sprite) with the attacks they have in the 2D game.
import * as THREE from 'three';
import { G, PX, Plane2D, clamp, lerp, damp, dampAngle, angDiff, rand, collideWorld, solidAt, TAU, ARENA_R, tex } from './core.js';
import { PAL } from './fx.js';
import { glowVeins } from './world.js';
import { makeRigged, socket, loadStatic } from './rig.js';
import { ROSTER } from './roster.js';

export const TIERS = [
	{ name: 'Normal', hp: 1, dmg: 1, scale: 1, tint: null },
	{ name: '★ Alpha', hp: 1.8, dmg: 1.3, scale: 1.12, tint: 0xffd166 },
	{ name: '★★ Elder', hp: 3, dmg: 1.7, scale: 1.25, tint: 0xff9f5a },
	{ name: '★★★ Tyrant', hp: 5, dmg: 2.2, scale: 1.4, tint: 0xff5d7a }
];
const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75 }, o || {}));
const lit = (color, k) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k || 2.5, roughness: 0.4 });
function M(geo, mat, x, y, z, parent){ const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; if(parent) parent.add(m); return m; }
function piv(parent, x, y, z){ const p = new THREE.Group(); p.position.set(x || 0, y || 0, z || 0); parent.add(p); return p; }
export { M, piv, std, lit };

/* ================================================================== enemy fire */
const shotGeo = new THREE.IcosahedronGeometry(1, 2);
export class Shot {
	constructor(o){
		this.pos = new THREE.Vector3(o.x, o.y == null ? 1.1 : o.y, o.z); this.vel = new THREE.Vector3(o.vx || 0, o.vy || 0, o.vz || 0);
		this.r = o.r || 0.28; this.dmg = o.dmg || 40; this.life = o.life || 4; this.owner = o.owner || null;
		this.grav = o.grav || 0; this.bounces = o.bounces || 0; this.homing = o.homing || 0; this.burn = o.burn || 0;
		this.onLand = o.onLand || null; this.friendly = false; this.dead = false; this.unblockable = !!o.unblockable; this.kind = o.kind || 'fire';
		this.mesh = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(o.color || '#ff8a22').multiplyScalar(1.7) }));
		this.mesh.scale.setScalar(this.r); G.scene.add(this.mesh);
		G.shots.push(this);
	}
	// the magic engine treats enemy fire as foreign projectiles on its plane (px, px per frame)
	get x(){ return this.pos.x * PX; } set x(v){ this.pos.x = v / PX; }
	get y(){ return this.pos.z * PX; } set y(v){ this.pos.z = v / PX; }
	get vx(){ return this.vel.x * PX / 60; } set vx(v){ this.vel.x = v * 60 / PX; }
	get vy(){ return this.vel.z * PX / 60; } set vy(v){ this.vel.z = v * 60 / PX; }
	get size(){ return this.r * PX; } get radius(){ return this.r * PX; }
	reflect(by){ this.friendly = true; this.vel.multiplyScalar(-1.4); this.homing = 0; this.life = Math.max(this.life, 2); this.mesh.material.color.set('#9fe6ff').multiplyScalar(2.6); }
	update(dt){
		const P = G.player, fx = G.fx;
		this.life -= dt;
		if(this.homing && !this.friendly){ const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1, sp = Math.hypot(this.vel.x, this.vel.z); this.vel.x = damp(this.vel.x, dx / d * sp, this.homing, dt); this.vel.z = damp(this.vel.z, dz / d * sp, this.homing, dt); }
		this.vel.y -= this.grav * dt;
		this.pos.addScaledVector(this.vel, dt);
		if(this.kind === 'fire') fx.fire(this.pos.x, this.pos.y, this.pos.z, 1, this.r * 2.4, { vx: -this.vel.x * 0.1, vz: -this.vel.z * 0.1, up: 1, smoke: false, life: 0.6 });
		else fx.glow(this.pos.x, this.pos.y, this.pos.z, { life: 0.3, size: this.r * 2.5, size2: 0.05, color: PAL.yellow, color2: PAL.red, drag: 0 });
		let end = this.life <= 0;
		if(this.pos.y <= 0.05){ if(this.grav){ end = true; this.pos.y = 0.05; } else this.pos.y = 0.05; }
		if(!end && solidAt(this.pos.x, this.pos.z)){
			if(this.bounces > 0){
				this.bounces--; this.pos.addScaledVector(this.vel, -dt);
				// reflect off the arena wall (radial) or the nearest pillar
				let nx = -this.pos.x, nz = -this.pos.z;
				for(const p of G.pillars){ if(Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r + 1){ nx = this.pos.x - p.x; nz = this.pos.z - p.z; } }
				const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
				const vn = this.vel.x * nx + this.vel.z * nz; this.vel.x -= 2 * vn * nx; this.vel.z -= 2 * vn * nz;
				fx.burst(this.pos.x, this.pos.y, this.pos.z, '#ffb04a', 6, 5);
			} else end = true;
		}
		if(!end){
			if(!this.friendly){
				if(!P.dead && Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z) < this.r + P.radius && Math.abs(this.pos.y - (P.pos.y + 1)) < 1.3 + this.r){
					const sp = Math.hypot(this.vel.x, this.vel.z) || 1;
					P.hurt(this.dmg, { from: this.owner, shot: this, burn: this.burn, kb: { x: this.vel.x / sp * 4, z: this.vel.z / sp * 4 } });
					if(!this.friendly) end = true;
				}
			} else {
				for(const e of G.enemies){ if(e.dead) continue; if(Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < this.r + e.radius && this.pos.y < e.pos.y + e.height + 0.5){ e.hurt(this.dmg * 3, { color: '#9fe6ff' }); end = true; break; } }
			}
		}
		if(end || this.dead){
			this.dead = true; G.scene.remove(this.mesh); this.mesh.material.dispose();
			fx.burst(this.pos.x, this.pos.y, this.pos.z, '#ff9a3a', 10, 6);
			if(this.onLand && end) this.onLand(this);
			return false;
		}
		this.mesh.position.copy(this.pos);
		return true;
	}
}

/* a telegraphed blast: a ground warning for `delay`, then fire. opts: follow (Vector3 to track until lockAt), pillar, launch */
export function blast(x, z, r, delay, dmg, owner, o){
	o = o || {};
	const tele = G.fx.telegraph('circle', { x, z, r }, delay, o.color);
	const h = { kind: 'blast', x, z, r, t: 0, delay, dmg, owner, o, tele, done: false };
	G.hazards.push(h); return h;
}
export function firePatch(x, z, r, life, dps){
	const h = { kind: 'fire', x, z, r, t: 0, life, dps, tick: 0 };
	G.hazards.push(h); return h;
}
export function updateHazards(dt){
	const P = G.player, fx = G.fx;
	for(let i = G.hazards.length - 1; i >= 0; i--){
		const h = G.hazards[i]; h.t += dt;
		if(h.kind === 'blast'){
			if(h.o.follow && h.t < h.delay - (h.o.lock == null ? 0.35 : h.o.lock)){ h.x = h.o.follow.x; h.z = h.o.follow.z; h.tele.group.position.set(h.x, 0.06, h.z); }
			if(h.t >= h.delay){
				const big = h.r / 2.2;
				if(h.o.pillar){ for(let k = 0; k < 5; k++) fx.fire(h.x, 0.2 + k * 0.9, h.z, 6, 1.5, { spread: h.r * 0.45, up: 4 }); fx.embers(h.x, 0.5, h.z, 16, 9); fx.ring(h.x, h.z, 0.4, h.r * 1.2, 0.35, '#ffb04a'); fx.flash(h.x, 2, h.z, '#ff8a2a', 50, 0.3); fx.shake(0.25); }
				else fx.explosion(h.x, 0.3, h.z, big);
				if(!P.dead && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r + P.radius * 0.5 && P.pos.y < (h.o.tall || 3)){
					const dx = P.pos.x - h.x, dz = P.pos.z - h.z, d = Math.hypot(dx, dz) || 1;
					P.hurt(h.dmg, { from: h.owner, burn: h.o.burn, kb: { x: dx / d * 7, z: dz / d * 7, y: h.o.launch || 0 } });
				}
				if(h.o.leave) firePatch(h.x, h.z, h.r * 0.8, h.o.leave, 30);
				if(h.o.then) h.o.then(h);
				G.hazards.splice(i, 1);
			}
		} else {
			if(h.t >= h.life){ G.hazards.splice(i, 1); continue; }
			const k = Math.min(1, (h.life - h.t) / 0.6);
			const n = Math.ceil(h.r * 1.2);
			for(let q = 0; q < n; q++) if(Math.random() < 0.6 * k){ const a = rand(0, TAU), rr = Math.sqrt(Math.random()) * h.r; fx.fire(h.x + Math.cos(a) * rr, 0.1, h.z + Math.sin(a) * rr, 1, 0.9, { smoke: Math.random() < 0.2 }); }
			h.tick -= dt;
			if(h.tick <= 0 && !P.dead && P.pos.y < 0.8 && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r){ h.tick = 0.4; P.hurt(h.dps * 0.4, { burn: 1.5 }); }
		}
	}
}

/* ================================================================== the actor base */
const barGeo = new THREE.PlaneGeometry(1, 1);
export class Enemy {
	constructor(def, x, z, opts){
		opts = opts || {};
		this.def = def; this.name = def.name; this.type = def.id;
		this.tier = TIERS[opts.tier || 0]; this.passive = !!opts.passive; this.hpMode = opts.hpMode || 1;
		this.pos = new THREE.Vector3(x, 0, z); this.vel = new THREE.Vector3(); this.kb = new THREE.Vector3();
		this.yaw = Math.atan2(-x, -z); this.radius = def.radius * this.tier.scale; this.height = def.height * this.tier.scale;
		this.maxHp = Math.round(def.hp * this.tier.hp * (this.hpMode > 1 && this.hpMode < 1e6 ? this.hpMode : 1)); this.hp = this.maxHp;
		this.dmgMul = this.tier.dmg; this.flies = !!def.flies; this.hover = def.hover || 0; this.pos.y = this.hover;
		this.speed = def.speed; this.slowT = 0; this.stunT = 0; this.frozenT = 0; this.burn = null; this.flash = 0; this.dead = false; this.dying = 0;
		this.cd = rand(0.6, 1.6); this.routine = null; this.teles = []; this.age = 0; this.untargetable = false; this.air = false;
		this.e2 = new Plane2D(this);
		this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.scale.setScalar(this.tier.scale);
		G.scene.add(this.root);
		this.mats = [];
		this.build();
		this.body.traverse(o => { if(o.isMesh && o.material && o.material.emissive && !this.mats.includes(o.material)) this.mats.push(o.material); });
		for(const m of this.mats){ m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; }
		if(this.tier.tint){ const L = new THREE.PointLight(this.tier.tint, 6, 6, 2); L.position.y = this.height; this.root.add(L); }
		// health bar
		this.bar = new THREE.Group();
		const bg = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65, depthTest: false }));
		this.barFill = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: this.tier.tint || 0xff5a3a, depthTest: false }));
		bg.scale.set(1.3, 0.13, 1); this.barFill.scale.set(1.26, 0.09, 1); this.barFill.position.z = 0.001;
		this.bar.add(bg, this.barFill); this.bar.renderOrder = 30; bg.renderOrder = 30; this.barFill.renderOrder = 31;
		if(!def.boss) G.scene.add(this.bar);
		G.enemies.push(this);
		G.fx.ring(x, z, 0.3, this.radius * 3, 0.4, '#ff8a3a'); G.fx.fire(x, 0.3, z, 12, 1.4, { spread: this.radius });
	}
	build(){}
	animate(){}
	ai(){}

	/* ---- helpers for the AI ---- */
	toPlayer(){ const P = G.player, dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z; _tp.dx = dx; _tp.dz = dz; _tp.d = Math.hypot(dx, dz); _tp.ang = Math.atan2(dx, dz); return _tp; }
	face(ang, rate, dt){ this.yaw = dampAngle(this.yaw, ang, rate, dt); }
	move(dirx, dirz, speed, dt, acc){ const s = speed * (this.slowT > 0 ? 0.5 : 1); this.vel.x = damp(this.vel.x, dirx * s, acc || 6, dt); this.vel.z = damp(this.vel.z, dirz * s, acc || 6, dt); }
	forward(out){ return (out || _fw).set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
	*wait(t){ while(t > 0) t -= yield; }
	run(gen){ this.routine = gen; }
	tele(kind, o, dur, color){ const t = G.fx.telegraph(kind, o, dur, color); this.teles.push(t); return t; }
	shoot(o){ o.owner = this; o.dmg = (o.dmg || 40) * this.dmgMul; return new Shot(o); }
	hitPlayer(dmg, range, arc, o){
		const P = G.player, q = this.toPlayer();
		if(P.dead || q.d - P.radius > range) return false;
		if(arc && Math.abs(angDiff(this.yaw, q.ang)) > arc) return false;
		if(P.pos.y > (o && o.tall || 2.6) + this.pos.y) return false;
		return P.hurt(dmg * this.dmgMul, Object.assign({ from: this, kb: { x: q.dx / (q.d || 1) * 8, z: q.dz / (q.d || 1) * 8 } }, o || {}));
	}

	stagger(t){ if(this.def.boss) { this.stunT = Math.max(this.stunT, t * 0.6); return; } this.stunT = Math.max(this.stunT, t); this.cancel(); }
	cancel(){ this.routine = null; for(const t of this.teles) t.dead = true; this.teles.length = 0; this.untargetable = false; }

	hurt(dmg, info){
		if(this.dead) return;
		info = info || {};
		if(this.onHurt) dmg = this.onHurt(dmg, info);
		if(!(dmg > 0)) return;
		if(this.hpMode < 1e6) this.hp -= dmg;
		this.flash = 0.12;
		if(!info.dot || Math.random() < 0.5) G.fx.number(_n.set(this.pos.x, this.pos.y + this.height + 0.3, this.pos.z), Math.round(dmg) + (info.crit ? '!' : ''), info.color || '#ffffff', info.crit);
		if(info.melee){
			const P = G.player, dx = this.pos.x - P.pos.x, dz = this.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, w = this.def.weight || 1;
			this.kb.x += dx / d * (info.kx || 4) * 0.9 / w; this.kb.z += dz / d * (info.kx || 4) * 0.9 / w;
			if(info.ky < -6 && w <= 1.2 && !this.def.boss){ this.vel.y = -info.ky * 0.55; this.air = true; }
			if(info.stun && !this.def.boss && w <= 2) { this.stunT = Math.max(this.stunT, info.stun / 60 * 0.7); if(w <= 1.2) this.cancel(); }
		}
		if(this.hp <= 0) this.die();
	}
	die(){
		this.dead = true; this.cancel();
		G.fx.explosion(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z, Math.max(0.6, this.radius * 1.2));
		if(this.onDeath) this.onDeath();
	}
	dispose(){ G.scene.remove(this.root); G.scene.remove(this.bar); this.root.traverse(o => { if(o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }

	update(dt){
		this.age += dt;
		if(this.dead){ this.dying += dt; this.body.scale.setScalar(Math.max(0.001, this.tier.scale * (1 - this.dying / 0.35))); this.body.rotation.y += dt * 9; return this.dying < 0.35; }
		if(this.slowT > 0) this.slowT -= dt; if(this.frozenT > 0) this.frozenT -= dt; this.flash -= dt; this.cd -= dt;
		if(this.burn){ this.burn.t -= dt; this.burn.acc = (this.burn.acc || 0) + dt; if(this.burn.acc >= 0.5){ this.burn.acc = 0; this.hurt(this.burn.dps * 0.5, { dot: true, color: '#ff8a3d' }); } if(Math.random() < 0.6) G.fx.fire(this.pos.x + rand(-1, 1) * this.radius, this.pos.y + rand(0.2, 1) * this.height, this.pos.z + rand(-1, 1) * this.radius, 1, 0.7, { smoke: false }); if(this.burn && this.burn.t <= 0) this.burn = null; if(this.dead) return true; }
		const stunned = this.stunT > 0;
		if(stunned){ this.stunT -= dt; this.vel.x *= 0.85; this.vel.z *= 0.85; }
		else if(this.passive){ this.vel.x *= 0.9; this.vel.z *= 0.9; this.face(this.toPlayer().ang, 3, dt); }
		else if(this.routine){ const r = this.routine.next(dt); if(r.done) this.routine = null; }
		else this.ai(dt);
		// physics
		if(this.air || (!this.flies && this.pos.y > 0)){ this.vel.y -= 26 * dt; this.pos.y += this.vel.y * dt; if(this.pos.y <= (this.flies ? this.hover : 0) && this.vel.y < 0){ this.pos.y = this.flies ? this.hover : 0; this.vel.y = 0; this.air = false; } }
		else if(this.flies && !this.noHover) this.pos.y = damp(this.pos.y, this.hover + Math.sin(this.age * 2.2) * 0.18, 4, dt);
		this.pos.x += (this.vel.x + this.kb.x) * dt; this.pos.z += (this.vel.z + this.kb.z) * dt;
		this.kb.multiplyScalar(Math.max(0, 1 - 5 * dt));
		if(this.e2.vx || this.e2.vy){ const k = this.def.boss ? 0.2 : 1.6 / (this.def.weight || 1); this.kb.x += this.e2.vx * k; this.kb.z += this.e2.vy * k; this.e2.vx = this.e2.vy = 0; }
		if(!this.noCollide) collideWorld(this.pos, this.radius);
		// look
		this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
		const fl = this.flash > 0 ? 1 : 0, fz = this.frozenT > 0 ? 1 : 0, key = fl + fz * 2;
		if(key !== this._lk){ this._lk = key; for(const m of this.mats){ if(fl){ m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = 1.6; } else if(fz){ m.emissive.setRGB(0.3, 0.6, 1); m.emissiveIntensity = 0.9; } else { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } } }
		if(!stunned || this.frozenT <= 0) this.animate(dt);
		if(!this.def.boss){
			this.bar.position.set(this.pos.x, this.pos.y + this.height + 0.55, this.pos.z); this.bar.quaternion.copy(G.camera.quaternion);
			const k = clamp(this.hp / this.maxHp, 0, 1); this.barFill.scale.x = 1.26 * k; this.barFill.position.x = -0.63 * (1 - k);
			this.bar.visible = this.hp < this.maxHp || !!this.tier.tint;
		}
		return true;
	}
}
const _tp = { dx: 0, dz: 0, d: 0, ang: 0 }, _fw = new THREE.Vector3(), _n = new THREE.Vector3();

/* ================================================================== IMP — a flying harasser */
class Imp extends Enemy {
	build(){
		this.strafe = Math.random() < 0.5 ? 1 : -1;
		const r = makeRigged('imp', { glow: 0.3 });
		if(r){ this.rig = r; r.group.position.y = -0.62; this.body.add(r.group); return; }
		const skin = std(0xc22a12), dark = std(0x5a0d08), eye = lit(0xffe04a, 3), b = this.body;
		this.torso = piv(b, 0, 0.1, 0);
		M(new THREE.SphereGeometry(0.3, 12, 10), skin, 0, 0, 0, this.torso).scale.set(1, 1.15, 0.9);
		this.head = piv(this.torso, 0, 0.42, 0.05);
		M(new THREE.SphereGeometry(0.24, 12, 10), skin, 0, 0, 0, this.head);
		for(const s of [-1, 1]){
			const h = M(new THREE.ConeGeometry(0.06, 0.26, 6), dark, s * 0.15, 0.24, -0.02, this.head); h.rotation.z = -s * 0.5;
			M(new THREE.SphereGeometry(0.045, 8, 6), eye, s * 0.09, 0.03, 0.2, this.head);
			const ear = M(new THREE.ConeGeometry(0.05, 0.2, 4), skin, s * 0.26, 0.05, 0, this.head); ear.rotation.z = -s * 1.4;
		}
		M(new THREE.ConeGeometry(0.035, 0.1, 5), dark, 0, -0.08, 0.22, this.head).rotation.x = Math.PI;
		this.wings = [];
		for(const s of [-1, 1]){
			const w = piv(this.torso, s * 0.2, 0.2, -0.15);
			const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(0.75, 0.35); shp.lineTo(0.62, -0.02); shp.lineTo(0.72, -0.28); shp.lineTo(0.42, -0.14); shp.lineTo(0.36, -0.4); shp.lineTo(0.12, -0.2); shp.closePath();
			const m = M(new THREE.ShapeGeometry(shp), std(0x7a140c, { side: THREE.DoubleSide }), 0, 0, 0, w); m.scale.x = s;
			this.wings.push({ w, s });
		}
		this.arms = [];
		for(const s of [-1, 1]){ const a = piv(this.torso, s * 0.3, 0.12, 0.02); M(new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), skin, 0, -0.14, 0, a); this.arms.push(a); const l = piv(this.torso, s * 0.13, -0.28, 0); M(new THREE.CapsuleGeometry(0.06, 0.2, 3, 6), skin, 0, -0.12, 0, l).rotation.x = 0.5; }
		this.tail = [];
		let p = piv(this.torso, 0, -0.2, -0.22);
		for(let i = 0; i < 6; i++){ M(new THREE.SphereGeometry(0.05 - i * 0.005, 6, 5), dark, 0, 0, 0, p); this.tail.push(p); p = piv(p, 0, -0.03, -0.11); }
		M(new THREE.ConeGeometry(0.07, 0.14, 4), dark, 0, 0, -0.04, p).rotation.x = -Math.PI / 2;
		this.strafe = Math.random() < 0.5 ? 1 : -1;
	}
	animate(dt){
		if(this.rig){
			const t = this.age, B = this.rig.bones, f = 0.25 + Math.sin(t * 22) * 0.7, sp = Math.hypot(this.vel.x, this.vel.z);
			B.wingR.rotation.set(0, f, -0.15 - Math.sin(t * 22) * 0.2); B.wingL.rotation.set(0, -f, 0.15 + Math.sin(t * 22) * 0.2);
			B.tail.rotation.y = Math.sin(t * 5) * 0.5; B.head.rotation.set(Math.sin(t * 3) * 0.06 - (this.casting ? 0.25 : 0), Math.sin(t * 1.7) * 0.15, 0);
			this.rig.group.rotation.x = damp(this.rig.group.rotation.x, 0.15 + clamp(sp * 0.05, 0, 0.5), 8, dt);
			if(Math.random() < 0.15) G.fx.embers(this.pos.x, this.pos.y, this.pos.z, 1, 1.5);
			return;
		}
		const t = this.age;
		for(const { w, s } of this.wings) w.rotation.y = s * (0.3 + Math.sin(t * 22) * 0.75);
		this.torso.rotation.x = 0.25 + clamp(Math.hypot(this.vel.x, this.vel.z) * 0.05, 0, 0.5);
		this.tail.forEach((p, i) => { p.rotation.y = Math.sin(t * 5 - i * 0.7) * 0.3; });
		for(const a of this.arms) a.rotation.x = this.casting ? -2.4 : -0.4 + Math.sin(t * 4) * 0.2;
		if(Math.random() < 0.15) G.fx.embers(this.pos.x, this.pos.y, this.pos.z, 1, 1.5);
	}
	ai(dt){
		const q = this.toPlayer();
		this.face(q.ang, 8, dt);
		const want = 8, radial = clamp((q.d - want) * 0.6, -1, 1), tx = -q.dz / (q.d || 1) * this.strafe, tz = q.dx / (q.d || 1) * this.strafe;
		this.move(q.dx / (q.d || 1) * radial + tx * 0.8, q.dz / (q.d || 1) * radial + tz * 0.8, this.speed, dt, 4);
		if(Math.random() < dt * 0.4) this.strafe *= -1;
		if(this.cd <= 0 && q.d < 17){ const r = Math.random(); this.run(r < 0.4 ? this.emberOrbit() : r < 0.72 ? this.cinderFakeout() : this.wildfireTrail()); }
	}
	*emberOrbit(){
		this.casting = true; const orbs = [];
		for(let i = 0; i < 3; i++){ const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb040').multiplyScalar(2.6) })); m.scale.setScalar(0.2); G.scene.add(m); orbs.push(m); }
		let t = 0;
		try {
			while(t < 1.15){ const dt = yield; t += dt; this.vel.x *= 0.9; this.vel.z *= 0.9; this.face(this.toPlayer().ang, 8, dt); orbs.forEach((m, i) => { const a = t * 6 + i * TAU / 3; m.position.set(this.pos.x + Math.cos(a) * 0.9, this.pos.y + 0.3 + Math.sin(a * 2) * 0.15, this.pos.z + Math.sin(a) * 0.9); G.fx.fire(m.position.x, m.position.y, m.position.z, 1, 0.5, { smoke: false }); }); }
			for(const m of orbs){
				const P = G.player, dx = P.pos.x - m.position.x, dz = P.pos.z - m.position.z, d = Math.hypot(dx, dz) || 1;
				this.shoot({ x: m.position.x, y: m.position.y, z: m.position.z, vx: dx / d * 15, vy: (P.pos.y + 1 - m.position.y) / d * 15, vz: dz / d * 15, r: 0.22, dmg: 40, burn: 1.5 });
				G.scene.remove(m); m.material.dispose(); m.visible = false;
				yield* this.wait(0.22);
			}
		} finally { for(const m of orbs) if(m.visible){ G.scene.remove(m); m.material.dispose(); } this.casting = false; this.cd = rand(1.6, 2.6); }
	}
	*cinderFakeout(){
		const q = this.toPlayer(), side = Math.random() < 0.5 ? 1 : -1, sx = -q.dz / (q.d || 1) * side, sz = q.dx / (q.d || 1) * side;
		let t = 0; while(t < 0.28){ const dt = yield; t += dt; this.vel.x = sx * 16; this.vel.z = sz * 16; }
		this.vel.set(0, 0, 0); this.casting = true; yield* this.wait(0.18);
		const p = this.toPlayer(), P = G.player, lead = Math.min(0.5, p.d / 20);
		const ax = P.pos.x + P.vel.x * lead - this.pos.x, az = P.pos.z + P.vel.z * lead - this.pos.z, ad = Math.hypot(ax, az) || 1;
		this.shoot({ x: this.pos.x, y: this.pos.y + 0.2, z: this.pos.z, vx: ax / ad * 20, vy: (P.pos.y + 1 - this.pos.y) / ad * 20, vz: az / ad * 20, r: 0.26, dmg: 55, burn: 2 });
		yield* this.wait(0.3); this.casting = false; this.cd = rand(1.4, 2.2);
	}
	*wildfireTrail(){
		const q = this.toPlayer(), dx = q.dx / (q.d || 1), dz = q.dz / (q.d || 1), len = q.d + 6;
		const tl = this.tele('line', { x: this.pos.x, z: this.pos.z, len, w: 1.6, ang: q.ang }, 0.6);
		yield* this.wait(0.6);
		let t = 0, drop = 0; const dur = len / 17; this.noHover = true;
		try {
			while(t < dur){ const dt = yield; t += dt; this.vel.x = dx * 17; this.vel.z = dz * 17; this.pos.y = damp(this.pos.y, 0.7, 10, dt); drop -= dt; if(drop <= 0){ drop = 0.09; firePatch(this.pos.x, this.pos.z, 0.9, 3, 35 * this.dmgMul); } this.hitPlayer(35, 0.9, 0, { burn: 2 }); }
		} finally { this.noHover = false; this.vel.set(0, 0, 0); this.cd = rand(2.2, 3.2); }
	}
}

/* ================================================================== FLAME SERPENT — a lunging burrower */
class Serpent extends Enemy {
	build(){
		this.sink = 0; this.bend = 0; this.lastYaw = this.yaw;
		const r = makeRigged('serpent', { glow: 0.35 });
		if(r){ this.rig = r; r.group.position.z = -r.joint.s0.z; this.body.add(r.group); return; }
		const scale = std(0xc85a10, { emissive: 0x551400, emissiveIntensity: 0.6 }), belly = std(0xffb04a, { emissive: 0xff7a1a, emissiveIntensity: 0.9 }), dark = std(0x4a1606);
		this.headG = piv(this.body, 0, 0.45, 0);
		M(new THREE.SphereGeometry(0.34, 12, 10), scale, 0, 0, 0.1, this.headG).scale.set(1, 0.8, 1.4);
		this.jaw = piv(this.headG, 0, -0.1, 0.1); M(new THREE.BoxGeometry(0.4, 0.08, 0.5), dark, 0, 0, 0.2, this.jaw);
		for(const s of [-1, 1]){ M(new THREE.SphereGeometry(0.06, 8, 6), lit(0xffee66, 3), s * 0.17, 0.12, 0.38, this.headG); M(new THREE.ConeGeometry(0.035, 0.16, 5), std(0xfff2d0), s * 0.11, -0.12, 0.5, this.headG).rotation.x = Math.PI; }
		for(let i = 0; i < 4; i++){ const c = M(new THREE.ConeGeometry(0.07, 0.3 - i * 0.04, 4), lit(0xff7a1a, 1.8), 0, 0.3, -0.05 - i * 0.16, this.headG); c.rotation.x = -0.5; }
		this.segs = []; this.hist = [];
		for(let i = 0; i < 11; i++){
			const r = 0.3 - i * 0.02, g = new THREE.Group();
			M(new THREE.SphereGeometry(r, 10, 8), i % 2 ? scale : belly, 0, 0, 0, g).scale.set(1, 0.85, 1.3);
			if(i % 2 === 0) M(new THREE.ConeGeometry(0.05, 0.18, 4), lit(0xff7a1a, 1.6), 0, r * 0.9, 0, g);
			G.scene.add(g); this.segs.push(g);
		}
		for(let i = 0; i < 80; i++) this.hist.push(this.pos.clone());
		this.sink = 0;
	}
	dispose(){ super.dispose(); if(this.segs) for(const s of this.segs) G.scene.remove(s); }
	animate(dt){
		if(this.rig){
			const t = this.age, B = this.rig.bones, n = 10;
			let d = this.yaw - this.lastYaw; while(d > Math.PI) d -= TAU; while(d < -Math.PI) d += TAU; this.lastYaw = this.yaw;
			this.bend = damp(this.bend, clamp(d / Math.max(dt, 0.001), -4, 4), 6, dt);
			const sp = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4);
			for(let i = 1; i < n; i++) B['s' + i].rotation.y = Math.sin(t * 7 - i * 0.85) * (0.1 + 0.16 * sp) - this.bend * 0.07;
			B.s0.rotation.set(this.biting ? -0.5 : -0.12 + Math.sin(t * 5) * 0.04, Math.sin(t * 7) * 0.12, 0); B.s1.rotation.x = 0.1;
			this.rig.group.position.y = -this.sink * 1.4;
			if(this.sink > 0.5 && Math.random() < 0.6) G.fx.puff(this.pos.x + rand(-0.5, 0.5), 0.1, this.pos.z + rand(-0.5, 0.5), { vy: 1, life: 0.6, size: 0.5, size2: 1.4, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.5 });
			if(Math.random() < 0.25) G.fx.fire(this.pos.x - Math.sin(this.yaw) * rand(0.5, 4), 0.5, this.pos.z - Math.cos(this.yaw) * rand(0.5, 4), 1, 0.5, { smoke: false });
			return;
		}
		const t = this.age;
		this.hist.unshift(_n.set(this.pos.x, this.pos.y, this.pos.z).clone()); this.hist.length = 80;
		this.headG.position.y = 0.45 - this.sink * 1.6 + Math.sin(t * 5) * 0.04; this.headG.rotation.y = Math.sin(t * 6) * 0.25;
		this.jaw.rotation.x = this.biting ? 0.7 : 0.1 + Math.sin(t * 3) * 0.05;
		let acc = 0, hi = 0;
		this.segs.forEach((s, i) => {
			const gap = 0.36 * this.tier.scale;
			while(hi < this.hist.length - 1 && acc < gap * (i + 1)){ acc += this.hist[hi].distanceTo(this.hist[hi + 1]) || 0.02; hi++; }
			const p = this.hist[hi]; s.position.set(p.x + Math.sin(t * 7 - i * 0.8) * 0.12, 0.28 - this.sink * 1.6 + p.y, p.z + Math.cos(t * 7 - i * 0.8) * 0.12);
			s.scale.setScalar(this.dead ? Math.max(0.001, 1 - this.dying / 0.35) : this.tier.scale);
		});
		if(this.sink > 0.5 && Math.random() < 0.6) G.fx.puff(this.pos.x + rand(-0.5, 0.5), 0.1, this.pos.z + rand(-0.5, 0.5), { vy: 1, life: 0.6, size: 0.5, size2: 1.4, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.5 });
	}
	update(dt){ const r = super.update(dt); if(this.dead) this.animate(dt); return r; }
	ai(dt){
		const q = this.toPlayer(), wig = Math.sin(this.age * 6) * 0.5;
		this.face(q.ang + wig * 0.4, 6, dt);
		const f = this.forward();
		if(q.d > 3.2) this.move(f.x, f.z, this.speed, dt, 5); else this.move(0, 0, 0, dt, 6);
		if(this.cd <= 0){ const r = Math.random(); if(q.d < 7) this.run(r < 0.6 ? this.magmaFang() : this.burningCoil()); else if(q.d < 22) this.run(r < 0.55 ? this.burrowingFang() : this.magmaFang()); }
	}
	*magmaFang(){
		const q = this.toPlayer(); this.yaw = q.ang; this.vel.set(0, 0, 0);
		const len = Math.min(11, q.d + 3);
		this.tele('line', { x: this.pos.x, z: this.pos.z, len, w: 1.5, ang: q.ang }, 0.55);
		let t = 0; while(t < 0.55){ const dt = yield; t += dt; this.vel.x = -Math.sin(this.yaw) * 1.5; this.vel.z = -Math.cos(this.yaw) * 1.5; }
		this.biting = true; t = 0; let hit = false; const dur = len / 24;
		try { while(t < dur){ const dt = yield; t += dt; this.vel.x = Math.sin(this.yaw) * 24; this.vel.z = Math.cos(this.yaw) * 24; G.fx.fire(this.pos.x, 0.5, this.pos.z, 2, 1); if(!hit) hit = this.hitPlayer(90, 1.1, 1.2, { burn: 2.5 }); } }
		finally { this.biting = false; this.vel.set(0, 0, 0); this.cd = rand(1.4, 2.2); }
		yield* this.wait(0.45);
	}
	*burrowingFang(){
		let t = 0; this.vel.set(0, 0, 0);
		while(t < 0.4){ const dt = yield; t += dt; this.sink = t / 0.4; }
		this.untargetable = true; this.noCollide = true;
		const P = G.player, h = blast(P.pos.x, P.pos.z, 1.9, 1.25, 105 * this.dmgMul, this, { follow: P.pos, lock: 0.4, pillar: true, launch: 9, burn: 2 });
		this.teles.push(h.tele);
		try {
			t = 0; while(t < 1.25){ const dt = yield; t += dt; this.pos.x = damp(this.pos.x, h.x, 6, dt); this.pos.z = damp(this.pos.z, h.z, 6, dt); }
			this.pos.x = h.x; this.pos.z = h.z; this.untargetable = false;
			t = 0; this.vel.y = 0; while(t < 0.3){ const dt = yield; t += dt; this.sink = 1 - t / 0.3; }
		} finally { this.sink = 0; this.untargetable = false; this.noCollide = false; this.cd = rand(1.8, 2.6); }
		yield* this.wait(0.5);
	}
	*burningCoil(){
		const P = G.player, c = P.pos.clone(), r = 3.6; let a = Math.atan2(this.pos.x - c.x, this.pos.z - c.z), t = 0, drop = 0;
		this.tele('circle', { x: c.x, z: c.z, r: r + 0.6 }, 0.5);
		yield* this.wait(0.3);
		try { while(t < 1.5){ const dt = yield; t += dt; a += dt * 5.2; const tx = c.x + Math.sin(a) * r, tz = c.z + Math.cos(a) * r; this.vel.x = (tx - this.pos.x) * 12; this.vel.z = (tz - this.pos.z) * 12; this.yaw = a + Math.PI / 2; drop -= dt; if(drop <= 0){ drop = 0.07; firePatch(this.pos.x, this.pos.z, 0.8, 3.2, 40 * this.dmgMul); } } }
		finally { this.vel.set(0, 0, 0); this.cd = rand(2.4, 3.4); }
	}
}

/* ================================================================== EMBER MAGE — a kiting caster */
class EmberMage extends Enemy {
	build(){
		const r = makeRigged('mage', { glow: 0.3 });
		if(r){
			this.rig = r; this.body.add(r.group);
			const hand = socket(r, 'foreR', -0.47, 0.2, 0.02);
			this.orb = M(new THREE.IcosahedronGeometry(0.13, 1), lit(0xff8a1e, 3), 0, 0.22, 0, hand); this.orb.castShadow = false;
			const L = new THREE.PointLight(0xff7a1a, 5, 6, 2); L.position.y = 0.22; hand.add(L);
			this.armA = 0.3;
			return;
		}
		const robe = std(0x7a1e0c), trim = std(0xd9762a, { metalness: 0.5 }), dark = std(0x1a0806), b = this.body;
		const pts = [[0.02, 1.25], [0.2, 1.2], [0.26, 0.9], [0.3, 0.5], [0.44, 0.02], [0.46, 0]].map(p => new THREE.Vector2(p[0], p[1]));
		M(new THREE.LatheGeometry(pts, 16), robe, 0, 0, 0, b);
		M(new THREE.TorusGeometry(0.45, 0.03, 6, 20), trim, 0, 0.03, 0, b).rotation.x = Math.PI / 2;
		M(new THREE.TorusGeometry(0.27, 0.03, 6, 20), trim, 0, 0.88, 0, b).rotation.x = Math.PI / 2;
		this.head = piv(b, 0, 1.38, 0);
		M(new THREE.SphereGeometry(0.2, 12, 10), dark, 0, 0, 0, this.head);
		const hood = M(new THREE.SphereGeometry(0.26, 12, 10, 0, TAU, 0, Math.PI * 0.7), robe, 0, 0.02, -0.04, this.head); hood.rotation.x = -0.5;
		M(new THREE.ConeGeometry(0.12, 0.3, 8), robe, 0, 0.26, -0.12, this.head).rotation.x = -0.9;
		for(const s of [-1, 1]) M(new THREE.SphereGeometry(0.035, 6, 6), lit(0xffb030, 4), s * 0.07, 0.02, 0.17, this.head);
		this.armR = piv(b, -0.28, 1.12, 0); M(new THREE.CylinderGeometry(0.06, 0.11, 0.5, 8), robe, 0, -0.24, 0, this.armR);
		this.armL = piv(b, 0.28, 1.12, 0); M(new THREE.CylinderGeometry(0.06, 0.11, 0.5, 8), robe, 0, -0.24, 0, this.armL);
		this.staff = piv(this.armR, 0, -0.48, 0); this.staff.rotation.x = 1.3;
		M(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), dark, 0, 0.3, 0, this.staff);
		this.orb = M(new THREE.IcosahedronGeometry(0.12, 1), lit(0xff8a1e, 3.5), 0, 1.12, 0, this.staff);
		const L = new THREE.PointLight(0xff7a1a, 5, 6, 2); L.position.y = 1.12; this.staff.add(L);
	}
	animate(dt){
		if(this.rig){
			const t = this.age, c = this.casting ? 1 : 0, B = this.rig.bones;
			this.rig.group.position.y = Math.sin(t * 2.2) * 0.06 + 0.08;
			this.armA = damp(this.armA, c ? 1.9 : 0.25, 9, dt);
			const ab = c ? 0.5 : 0.75;
			B.armR.rotation.set(-this.armA, 0, Math.PI / 2 - ab); B.armL.rotation.set(-this.armA * 0.8, 0, -(Math.PI / 2 - ab));
			B.foreR.rotation.y = 0.35 + c * 0.2; B.foreL.rotation.y = -0.35;
			B.head.rotation.set(c ? -0.2 : Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.9) * 0.12, 0); B.spine.rotation.x = c ? -0.12 : 0.04;
			this.orb.rotation.y += dt * 3; this.orb.scale.setScalar(1 + Math.sin(t * 9) * 0.1 + c * 0.5);
			this.orb.getWorldPosition(_n); if(Math.random() < 0.4 + c * 0.5) G.fx.fire(_n.x, _n.y, _n.z, 1, 0.5 + c * 0.4, { smoke: false });
			return;
		}
		const t = this.age, c = this.casting ? 1 : 0;
		this.body.position.y = Math.sin(t * 2.2) * 0.05 + 0.06;
		this.armR.rotation.x = damp(this.armR.rotation.x, c ? -2.3 : -0.5, 10, dt); this.armL.rotation.x = damp(this.armL.rotation.x, c ? -1.7 : -0.2, 10, dt);
		this.orb.rotation.y += dt * 3; this.orb.scale.setScalar(1 + Math.sin(t * 9) * 0.1 + c * 0.5);
		this.orb.getWorldPosition(_n); if(Math.random() < 0.4 + c * 0.5) G.fx.fire(_n.x, _n.y, _n.z, 1, 0.5 + c * 0.4, { smoke: false });
	}
	ai(dt){
		const q = this.toPlayer(); this.face(q.ang, 7, dt);
		const nx = q.dx / (q.d || 1), nz = q.dz / (q.d || 1);
		if(q.d < 8) this.move(-nx, -nz, this.speed * 1.4, dt); else if(q.d > 15) this.move(nx, nz, this.speed, dt); else this.move(-nz * 0.5, nx * 0.5, this.speed * 0.6, dt);
		if(this.cd <= 0 && q.d < 24){ const r = Math.random(); this.run(r < 0.36 ? this.fireSigil() : r < 0.7 ? this.reboundFlame() : this.combustionMark()); }
	}
	*fireSigil(){
		this.casting = true; this.vel.set(0, 0, 0);
		try {
			const P = G.player;
			for(let i = 0; i < 3; i++){
				const lead = i * 0.35, h = blast(P.pos.x + P.vel.x * lead + rand(-1, 1) * i, P.pos.z + P.vel.z * lead + rand(-1, 1) * i, 2.1, 1.05, 110 * this.dmgMul, this, { pillar: true, burn: 2.5, leave: 1.6 });
				this.teles.push(h.tele); yield* this.wait(0.3);
			}
			yield* this.wait(0.6);
		} finally { this.casting = false; this.cd = rand(2, 3); }
	}
	*reboundFlame(){
		this.casting = true; this.vel.set(0, 0, 0);
		try {
			yield* this.wait(0.45);
			this.orb.getWorldPosition(_n); const q = this.toPlayer();
			for(const off of [-0.22, 0.22]){ const a = q.ang + off; this.shoot({ x: _n.x, y: 1.1, z: _n.z, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, r: 0.32, dmg: 60, bounces: 3, life: 5, burn: 2 }); }
			yield* this.wait(0.4);
		} finally { this.casting = false; this.cd = rand(1.8, 2.6); }
	}
	*combustionMark(){
		this.casting = true; this.vel.set(0, 0, 0);
		try {
			const P = G.player, h = blast(P.pos.x, P.pos.z, 2.6, 1.7, 130 * this.dmgMul, this, { follow: P.pos, lock: 0.42, burn: 3, color: '#ffd23a' });
			this.teles.push(h.tele); yield* this.wait(1.9);
		} finally { this.casting = false; this.cd = rand(2.4, 3.4); }
	}
}

/* ================================================================== MAGMA GOLEM — a slow tank */
class Golem extends Enemy {
	build(){
		const r = makeRigged('golem', {});
		if(r){
			this.rig = r; glowVeins(r.mat, 2.4); this.body.add(r.group);
			const chest = socket(r, 'spine', 0, 0.13, 0.13);
			this.core = M(new THREE.IcosahedronGeometry(0.2, 1), lit(0xffa030, 3), 0, 0, 0, chest); this.core.castShadow = false;
			const L = new THREE.PointLight(0xff6a1a, 8, 8, 2); chest.add(L);
			this.swing = 0; this.raise = 0; this.walkT = 0;
			return;
		}
		const rock = glowVeins(new THREE.MeshStandardMaterial({ map: tex('magma.jpg'), roughness: 0.9 }), 3.2), b = this.body;
		rock.emissive = new THREE.Color(0x000000);
		const R = (r, x, y, z, parent, sx, sy, sz) => { const m = M(new THREE.DodecahedronGeometry(r, 0), rock, x, y, z, parent); m.scale.set(sx || 1, sy || 1, sz || 1); m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); return m; };
		this.hips = piv(b, 0, 1.0, 0);
		R(0.55, 0, 0, 0, this.hips, 1.1, 0.7, 0.9);
		this.chest = piv(this.hips, 0, 0.75, 0);
		R(0.85, 0, 0.1, 0, this.chest, 1.25, 1, 0.95);
		this.core = M(new THREE.IcosahedronGeometry(0.3, 1), lit(0xffa030, 3), 0, 0.1, 0.62, this.chest);
		this.head = piv(this.chest, 0, 0.95, 0.1); R(0.36, 0, 0, 0, this.head);
		for(const s of [-1, 1]) M(new THREE.SphereGeometry(0.06, 6, 6), lit(0xffd24a, 4), s * 0.14, 0.02, 0.28, this.head);
		this.arms = [];
		for(const s of [-1, 1]){
			const sh = piv(this.chest, s * 1.15, 0.4, 0); R(0.45, 0, 0, 0, sh);
			R(0.36, 0, -0.6, 0, sh, 0.9, 1.4, 0.9);
			const el = piv(sh, 0, -1.05, 0); R(0.42, 0, -0.3, 0, el, 1, 1.3, 1); R(0.52, 0, -0.85, 0, el);
			this.arms.push({ sh, el, s });
		}
		this.legs = [];
		for(const s of [-1, 1]){ const l = piv(this.hips, s * 0.45, -0.15, 0); R(0.4, 0, -0.35, 0, l, 0.9, 1.3, 0.9); R(0.46, 0, -0.75, 0.05, l, 1, 0.6, 1.2); this.legs.push(l); }
		this.swing = 0; this.raise = 0; this.walkT = 0;
		const L = new THREE.PointLight(0xff6a1a, 8, 8, 2); L.position.set(0, 1.9, 0.8); b.add(L);
	}
	animate(dt){
		if(this.rig){
			const sp = Math.hypot(this.vel.x, this.vel.z), B = this.rig.bones; this.walkT += dt * (1.5 + sp * 2.2);
			const s = Math.sin(this.walkT), w = Math.min(1, sp * 0.8);
			B.legR.rotation.x = s * 0.5 * w; B.legL.rotation.x = -s * 0.5 * w; B.shinR.rotation.x = Math.max(0, -Math.cos(this.walkT)) * 0.5 * w; B.shinL.rotation.x = Math.max(0, Math.cos(this.walkT)) * 0.5 * w;
			B.hips.position.y = this.rig.rest.hips.y + Math.abs(Math.cos(this.walkT)) * 0.07 * w;
			B.spine.rotation.set(0.06 - this.raise * 0.35 + this.swing * 0.5, s * 0.08 * w, s * 0.04 * w);
			const ax = -this.raise * 2.5 + this.swing * 1.0;
			B.armR.rotation.x = damp(B.armR.rotation.x, ax + s * 0.3 * w, 14, dt); B.armL.rotation.x = damp(B.armL.rotation.x, ax - s * 0.3 * w, 14, dt);
			B.foreR.rotation.x = damp(B.foreR.rotation.x, -0.25 - this.raise * 0.6, 14, dt); B.foreL.rotation.x = B.foreR.rotation.x;
			B.head.rotation.y = Math.sin(this.age * 0.8) * 0.12;
			const k = this.charge || 0; this.core.scale.setScalar(1 + k * 1.6 + Math.sin(this.age * 6) * 0.1); this.core.material.emissiveIntensity = 3 + k * 6;
			if(Math.random() < 0.15 + k){ this.core.getWorldPosition(_n); G.fx.fire(_n.x, _n.y, _n.z, 1, 0.6 + k, { smoke: false }); }
			return;
		}
		const sp = Math.hypot(this.vel.x, this.vel.z); this.walkT += dt * (1.5 + sp * 2.2);
		const s = Math.sin(this.walkT);
		this.legs[0].rotation.x = s * 0.5; this.legs[1].rotation.x = -s * 0.5;
		this.hips.position.y = 1.0 + Math.abs(Math.cos(this.walkT)) * 0.06; this.chest.rotation.z = s * 0.05; this.chest.rotation.x = 0.1 + this.raise * -0.35 + this.swing * 0.5;
		for(const a of this.arms){ a.sh.rotation.x = damp(a.sh.rotation.x, -this.raise * 2.7 + this.swing * 1.2 + s * 0.25 * a.s, 14, dt); a.el.rotation.x = damp(a.el.rotation.x, -0.35 - this.raise * 0.5, 14, dt); a.sh.rotation.z = a.s * (0.15 + this.raise * 0.25); }
		const k = this.charge || 0; this.core.scale.setScalar(1 + k * 1.2 + Math.sin(this.age * 6) * 0.08); this.core.material.emissiveIntensity = 3 + k * 6;
		if(Math.random() < 0.2 + k) { this.core.getWorldPosition(_n); G.fx.fire(_n.x, _n.y, _n.z, 1, 0.6 + k, { smoke: false }); }
	}
	ai(dt){
		const q = this.toPlayer(); this.face(q.ang, 2.6, dt);
		const f = this.forward();
		if(q.d > 3.4) this.move(f.x, f.z, this.speed, dt, 3); else this.move(0, 0, 0, dt, 5);
		if(this.cd <= 0){
			if(this.hp < this.maxHp * 0.4 && !this.collapsed){ this.collapsed = true; this.run(this.moltenCollapse()); return; }
			const r = Math.random();
			if(q.d < 4.6) this.run(r < 0.65 ? this.volcanicFists() : this.magmaCore());
			else if(q.d < 20) this.run(r < 0.6 ? this.faultline() : this.magmaCore());
		}
	}
	*volcanicFists(){
		this.vel.set(0, 0, 0);
		try {
			for(let n = 0; n < 2; n++){
				const q = this.toPlayer(); this.yaw = dampAngle(this.yaw, q.ang, 1, 1);
				this.tele('cone', { x: this.pos.x, z: this.pos.z, r: 5.2, ang: Math.PI / 2 - this.yaw, arc: 1.5 }, 0.7);
				let t = 0; while(t < 0.7){ const dt = yield; t += dt; this.raise = Math.min(1, t / 0.5); }
				this.raise = 0; this.swing = 1;
				const f = this.forward(); G.fx.explosion(this.pos.x + f.x * 3, 0.2, this.pos.z + f.z * 3, 1.1);
				this.hitPlayer(150, 5.2, 0.8, { kb: { x: f.x * 13, z: f.z * 13, y: 6 } });
				yield* this.wait(0.35); this.swing = 0; yield* this.wait(0.25);
			}
		} finally { this.raise = 0; this.swing = 0; this.cd = rand(1.6, 2.4); }
	}
	*faultline(){
		this.vel.set(0, 0, 0); const q = this.toPlayer(); this.yaw = q.ang;
		const len = 18, dx = Math.sin(q.ang), dz = Math.cos(q.ang);
		this.tele('line', { x: this.pos.x, z: this.pos.z, len, w: 2.6, ang: q.ang }, 0.9);
		try {
			let t = 0; while(t < 0.9){ const dt = yield; t += dt; this.raise = Math.min(1, t / 0.6); }
			this.raise = 0; this.swing = 1; G.fx.shake(0.5);
			for(let i = 1; i <= 7; i++){ const h = blast(this.pos.x + dx * i * 2.5, this.pos.z + dz * i * 2.5, 1.5, 0.05, 120 * this.dmgMul, this, { pillar: true, launch: 7, burn: 2, leave: 1.2 }); h.tele.dead = true; yield* this.wait(0.07); }
			yield* this.wait(0.5);
		} finally { this.raise = 0; this.swing = 0; this.cd = rand(2, 3); }
	}
	*magmaCore(){
		this.vel.set(0, 0, 0);
		try {
			let t = 0; while(t < 1.0){ const dt = yield; t += dt; this.charge = t; }
			this.core.getWorldPosition(_n);
			for(let i = 0; i < 10; i++){ const a = i / 10 * TAU + rand(-0.15, 0.15), sp = rand(5, 10); this.shoot({ x: _n.x, y: _n.y, z: _n.z, vx: Math.sin(a) * sp, vy: rand(8, 11), vz: Math.cos(a) * sp, grav: 20, r: 0.42, dmg: 70, burn: 2, life: 5, color: '#ffc04a', onLand: (s) => firePatch(s.pos.x, s.pos.z, 1.5, 3.5, 40 * this.dmgMul) }); }
			G.fx.explosion(_n.x, _n.y, _n.z, 0.9); this.charge = 0; yield* this.wait(0.7);
		} finally { this.charge = 0; this.cd = rand(2.4, 3.4); }
	}
	*moltenCollapse(){
		this.vel.set(0, 0, 0);
		const h = blast(this.pos.x, this.pos.z, 7.5, 1.8, 220 * this.dmgMul, this, { launch: 10, burn: 4, leave: 4, follow: this.pos, lock: 0 });
		this.teles.push(h.tele);
		try { let t = 0; while(t < 1.8){ const dt = yield; t += dt; this.raise = Math.min(1, t); this.charge = t / 1.2; } this.raise = 0; this.swing = 1; yield* this.wait(0.8); }
		finally { this.raise = 0; this.swing = 0; this.charge = 0; this.cd = 2.5; }
	}
}

/* ================================================================== FIRE SPRITE — a small fast flame */
class Sprite extends Enemy {
	build(){
		this.coreM = M(new THREE.IcosahedronGeometry(0.22, 2), lit(0xff8a20, 1.8), 0, 0, 0, this.body); this.coreM.castShadow = false;
		for(const s of [-1, 1]) M(new THREE.SphereGeometry(0.045, 6, 6), std(0x1a0500), s * 0.08, 0.03, 0.19, this.body);
		const L = new THREE.PointLight(0xff9a2a, 7, 7, 2); this.body.add(L);
		this.strafe = Math.random() < 0.5 ? 1 : -1;
	}
	animate(dt){
		this.coreM.scale.setScalar(1 + Math.sin(this.age * 14) * 0.12);
		G.fx.fire(this.pos.x, this.pos.y - 0.05, this.pos.z, 2, 0.75 * this.tier.scale, { smoke: false, vx: -this.vel.x * 0.2, vz: -this.vel.z * 0.2 });
	}
	ai(dt){
		const q = this.toPlayer(); this.face(q.ang, 10, dt);
		const want = 6.5, nx = q.dx / (q.d || 1), nz = q.dz / (q.d || 1), radial = clamp((q.d - want) * 0.7, -1, 1), wob = Math.sin(this.age * 3.1) * 0.6;
		this.move(nx * radial - nz * this.strafe * (0.9 + wob), nz * radial + nx * this.strafe * (0.9 + wob), this.speed, dt, 5);
		if(Math.random() < dt * 0.5) this.strafe *= -1;
		if(this.cd <= 0 && q.d < 18){ const r = Math.random(); this.run(r < 0.36 ? this.emberBlink() : r < 0.7 ? this.cometDive() : this.emberMines()); }
	}
	*emberBlink(){
		const P = G.player, a = rand(0, TAU), tx = P.pos.x + Math.sin(a) * 4.5, tz = P.pos.z + Math.cos(a) * 4.5;
		G.fx.burst(this.pos.x, this.pos.y, this.pos.z, '#ffb04a', 14, 7); this.body.visible = false; this.untargetable = true;
		try { yield* this.wait(0.25); this.pos.x = tx; this.pos.z = tz; collideWorld(this.pos, this.radius); } finally { this.body.visible = true; this.untargetable = false; }
		G.fx.burst(this.pos.x, this.pos.y, this.pos.z, '#ffb04a', 14, 7); this.vel.set(0, 0, 0);
		yield* this.wait(0.3);
		const q = this.toPlayer();
		for(const off of [-0.3, 0, 0.3]){ const an = q.ang + off; this.shoot({ x: this.pos.x, y: this.pos.y, z: this.pos.z, vx: Math.sin(an) * 14, vy: (P.pos.y + 1 - this.pos.y) / (q.d || 1) * 14, vz: Math.cos(an) * 14, r: 0.18, dmg: 35, burn: 1.5 }); }
		this.cd = rand(1.4, 2.2); yield* this.wait(0.25);
	}
	*cometDive(){
		const P = G.player; this.vel.set(0, 0, 0); this.noHover = true;
		try {
			let t = 0; while(t < 0.5){ const dt = yield; t += dt; this.pos.y = damp(this.pos.y, 5, 6, dt); }
			const tx = P.pos.x + P.vel.x * 0.3, tz = P.pos.z + P.vel.z * 0.3;
			this.tele('circle', { x: tx, z: tz, r: 2.2 }, 0.55);
			yield* this.wait(0.3);
			const sx = this.pos.x, sy = this.pos.y, sz = this.pos.z; t = 0;
			while(t < 0.25){ const dt = yield; t += dt; const k = Math.min(1, t / 0.25); this.pos.set(lerp(sx, tx, k), lerp(sy, 0.3, k * k), lerp(sz, tz, k)); }
			G.fx.explosion(tx, 0.3, tz, 0.9);
			if(Math.hypot(P.pos.x - tx, P.pos.z - tz) < 2.2 + P.radius && P.pos.y < 2.5) P.hurt(80 * this.dmgMul, { from: this, burn: 2, kb: { x: (P.pos.x - tx) * 3, z: (P.pos.z - tz) * 3, y: 5 } });
			yield* this.wait(0.4);
		} finally { this.noHover = false; this.cd = rand(1.8, 2.8); }
	}
	*emberMines(){
		for(let i = 0; i < 3; i++){
			const x = this.pos.x + rand(-1.5, 1.5), z = this.pos.z + rand(-1.5, 1.5);
			const P = G.player, mine = blast(x, z, 2.0, 5, 70 * this.dmgMul, this, { color: '#ffd23a', burn: 2 });
			mine.o.then = null; mine.arm = 0.7;
			// a mine goes off early when you step near it
			const check = setInterval(() => { if(!G.hazards.includes(mine)){ clearInterval(check); return; } if(mine.t > mine.arm && mine.delay - mine.t > 0.35 && Math.hypot(P.pos.x - mine.x, P.pos.z - mine.z) < 1.7){ mine.delay = mine.t + 0.35; mine.tele.t = mine.tele.dur - 0.35; } }, 80);
			this.shoot({ x: this.pos.x, y: this.pos.y, z: this.pos.z, vx: (x - this.pos.x) * 2, vy: 3, vz: (z - this.pos.z) * 2, grav: 18, r: 0.16, dmg: 0, life: 1 });
			yield* this.wait(0.22);
		}
		this.cd = rand(2.2, 3.2);
	}
}

/* ================================================================== training dummy */
class Dummy extends Enemy {
	build(){
		const wood = std(0x7a5230), straw = std(0xd9b660), b = this.body;
		M(new THREE.CylinderGeometry(0.09, 0.11, 1.5, 8), wood, 0, 0.75, 0, b);
		M(new THREE.CylinderGeometry(0.34, 0.3, 0.75, 10), straw, 0, 1.2, 0, b);
		M(new THREE.SphereGeometry(0.24, 10, 8), straw, 0, 1.82, 0, b);
		M(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6), wood, 0, 1.35, 0, b).rotation.z = Math.PI / 2;
		M(new THREE.CylinderGeometry(0.4, 0.5, 0.12, 10), wood, 0, 0.06, 0, b);
	}
	ai(dt){ this.vel.x *= 0.8; this.vel.z *= 0.8; }
	animate(dt){ this.body.rotation.z = damp(this.body.rotation.z, this.flash > 0 ? 0.2 : 0, 8, dt); }
}

/* ================================================================== every other enemy in the game — a model on a stand
   These have no 3D behaviour yet: they stand where you put them and can be hit. Each shows its 3D model when the file
   exists (3d/assets/models/<id>.glb, and <id>-alpha / -elder / -tyrant.glb for the starred versions). Until then it
   shows the first frame of its 2D sprite sheet as a card, or a plain marker if it has no sheet. */
const TIER_KEYS = ['', '-alpha', '-elder', '-tyrant'];
const MODEL_ALIAS = { flameSerpent: 'serpent', emberMage: 'mage', magmaGolem: 'golem', fireDragon: 'dragon' };
const sheetLoader = new THREE.TextureLoader();
class Statue extends Enemy {
	build(){
		const R = this.def.roster, H = this.def.height, tierKey = TIER_KEYS[TIERS.indexOf(this.tier)] || '';
		this.holder = new THREE.Group(); this.body.add(this.holder);
		// the stand-in: the 2D art as a card (or a marker), shown until a model arrives
		if(R.sheet){
			const src = R.sheet.tiers && tierKey ? R.sheet.src.replace(/\.png$/, tierKey + '.png') : R.sheet.src;
			const t = sheetLoader.load(new URL('../../2d/' + src, import.meta.url).href);
			t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
			t.repeat.set(1 / R.sheet.cols, 1 / R.sheet.rows); t.offset.set(0, 1 - 1 / R.sheet.rows);
			const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.05 }));
			sp.scale.set(H * 1.25, H * 1.25, 1); sp.position.y = H * 0.55; this.holder.add(sp); this.card = sp;
		} else {
			M(new THREE.CapsuleGeometry(this.def.radius * 0.8, Math.max(0.2, H - this.def.radius * 1.6), 4, 12), std(new THREE.Color(R.color).getHex(), { emissive: new THREE.Color(R.color).multiplyScalar(0.25).getHex() }), 0, H / 2, 0, this.holder);
		}
		const id = MODEL_ALIAS[R.id] || R.id;
		// the starred model if there is one, otherwise the plain model
		(tierKey ? loadStatic(id + tierKey).then(m => m || loadStatic(id)) : loadStatic(id)).then(m => { if(m && !this.dead) this.setModel(m); });
	}
	setModel(m){
		const g = m.geometry.clone(); g.computeBoundingBox();
		const bb = g.boundingBox, s = this.def.height / Math.max(0.001, bb.max.y - bb.min.y);
		g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); g.scale(s, s, s);
		const mat = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.78, emissive: 0xffffff, emissiveMap: m.map, emissiveIntensity: 0.12, side: THREE.DoubleSide });
		mat.userData.e0 = mat.emissive.clone(); mat.userData.i0 = 0.12; this.mats.push(mat);
		this.holder.clear(); this.card = null; this.hasModel = true;
		const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; this.holder.add(mesh);
	}
	ai(dt){ this.vel.x *= 0.8; this.vel.z *= 0.8; this.face(this.toPlayer().ang, 2, dt); }
	animate(dt){ this.holder.position.y = this.flies ? Math.sin(this.age * 2) * 0.15 : 0; }
}
export const STATUES = ROSTER.filter(r => !['imp', 'flameSerpent', 'emberMage', 'magmaGolem', 'fireSprite', 'fireDragon'].includes(r.id));
export function statueDef(id){
	const r = ROSTER.find(q => q.id === id); if(!r) return null;
	const height = clamp(r.h / 30 * 1.5, 0.8, 8), radius = clamp(r.w / 30 * 0.55, 0.35, 3.5);
	return { id: r.id, name: r.name, cls: Statue, hp: r.hp, radius, height, speed: 0, flies: r.flies, hover: r.flies ? 1.2 : 0, weight: 50, roster: r, statue: true };
}
export function spawnStatue(id, x, z, opts){
	const def = statueDef(id); if(!def) return null;
	const p = new THREE.Vector3(x, 0, z); collideWorld(p, def.radius + 0.2);
	return new Statue(def, p.x, p.z, Object.assign({ passive: true }, opts || {}));
}

export const TYPES = {
	imp:          { id: 'imp', name: 'Imp', cls: Imp, hp: 350, radius: 0.42, height: 1.0, speed: 6.2, flies: true, hover: 2.0, weight: 0.7 },
	flameSerpent: { id: 'flameSerpent', name: 'Flame Serpent', cls: Serpent, hp: 480, radius: 0.55, height: 0.9, speed: 7, weight: 1 },
	emberMage:    { id: 'emberMage', name: 'Ember Mage', cls: EmberMage, hp: 300, radius: 0.45, height: 1.7, speed: 3.2, weight: 1 },
	magmaGolem:   { id: 'magmaGolem', name: 'Magma Golem', cls: Golem, hp: 1100, radius: 1.15, height: 3.0, speed: 2.4, weight: 3 },
	fireSprite:   { id: 'fireSprite', name: 'Fire Sprite', cls: Sprite, hp: 200, radius: 0.3, height: 0.5, speed: 8.5, flies: true, hover: 1.3, weight: 0.5 },
	dummy:        { id: 'dummy', name: 'Training Dummy', cls: Dummy, hp: 1e7, radius: 0.4, height: 2.0, speed: 0, weight: 50 }
};
export function spawn(type, x, z, opts){
	const def = TYPES[type]; if(!def) return null;
	const p = new THREE.Vector3(x, 0, z); collideWorld(p, def.radius + 0.2);
	return new def.cls(def, p.x, p.z, opts);
}
export function updateEnemies(dt){
	for(let i = G.enemies.length - 1; i >= 0; i--){ const e = G.enemies[i]; if(!e.update(dt)){ e.dispose(); G.enemies.splice(i, 1); } }
	for(let i = G.shots.length - 1; i >= 0; i--){ if(!G.shots[i].update(dt)) G.shots.splice(i, 1); }
	updateHazards(dt);
}
export function clearEnemies(){
	for(const e of G.enemies){ e.cancel(); e.dispose(); } G.enemies.length = 0;
	for(const s of G.shots){ G.scene.remove(s.mesh); s.dead = true; } G.shots.length = 0;
	for(const h of G.hazards) if(h.tele) h.tele.dead = true; G.hazards.length = 0;
}
