// Ignaroth, the Inferno Dragon — the Fire Dungeon boss, rebuilt in 3D.
// The attack set and the way he chooses (close / mid / far pools, phase 2 and 3 additions, combos with a
// vulnerable window afterwards) follow 2d/js/enemies/ignaroth-kit.js.
import * as THREE from 'three';
import { G, clamp, lerp, damp, dampAngle, angDiff, rand, TAU, ARENA_R, tex } from './core.js';
import { Enemy, Shot, blast, firePatch, M, piv, std, lit, TYPES } from './enemies.js';
import { PAL } from './fx.js';
import { glowVeins } from './world.js';
import { makeRigged, socket } from './rig.js';

class Ignaroth extends Enemy {
	/* the Higgsfield dragon model, rigged in rig.js: neck + head, two-part wings, a five-bone tail */
	buildRig(r){
		this.rig = r; r.group.position.z = -r.joint.body.z; this.body.add(r.group);
		this.mouth = socket(r, 'head', 0, 0.1, 0.5);
		this.mouthLight = new THREE.PointLight(0xff7a1a, 0, 22, 1.6); this.mouth.add(this.mouthLight);
		this.tailTip = socket(r, 't4', 0.28, -0.15, -0.5);
		this.wingTips = [[socket(r, 'wingR2', -0.5, 0.2, 0.3), socket(r, 'wingR2', -0.42, -0.05, 0.18)], [socket(r, 'wingL2', 0.5, 0.2, 0.3), socket(r, 'wingL2', 0.42, -0.05, 0.18)]];
		this.wingTrail = [G.fx.trail('#ff8a2a', 14), G.fx.trail('#ff8a2a', 14)];
		this.P = { flap: 0.25, flapSpeed: 2.2, fold: 0.9, neckPitch: 0, neckYaw: 0, jaw: 0.05, tailSwing: 0, pitch: 0, throat: 0, crouch: 0 };
		this.T = Object.assign({}, this.P);
		this.phase = 1; this.vulnerable = 0; this.flying = false; this.noHover = true; this.walkT = 0; this.isBoss = true; this.spin = 0;
		this.cd = 2.2; this.combo = null;
		G.ui.setBoss(this);
	}
	animateRig(dt){
		const P = this.P, T = this.T, t = this.age, B = this.rig.bones, g = this.rig.group;
		for(const k in T) P[k] = damp(P[k], T[k], 7, dt);
		const sp = Math.hypot(this.vel.x, this.vel.z); this.walkT += dt * (1.2 + sp * 0.9);
		const air = this.pos.y > 0.4, w = Math.min(1, sp * 0.4);
		g.position.y = -P.crouch * 0.7 + (air ? Math.sin(t * P.flapSpeed * 2 + 1) * 0.3 : Math.abs(Math.sin(this.walkT)) * 0.12 * w);
		g.rotation.set(P.pitch * 0.8 + (air ? -0.12 : 0), 0, air ? 0 : Math.sin(this.walkT) * 0.035 * w);
		const fl = Math.sin(t * P.flapSpeed * 2), up = fl * P.flap * 0.95 - P.fold * 0.5 + 0.1;
		B.wingR.rotation.set(0, -P.fold * 0.75, -up); B.wingL.rotation.set(0, P.fold * 0.75, up);
		const tip = Math.sin(t * P.flapSpeed * 2 - 0.9) * P.flap * 0.7 - P.fold * 0.85;
		B.wingR2.rotation.set(0, -P.fold * 0.5, -tip); B.wingL2.rotation.set(0, P.fold * 0.5, tip);
		B.neck.rotation.set(P.neckPitch * 0.38 + Math.sin(t * 1.6) * 0.03, P.neckYaw * 0.45, 0);
		B.head.rotation.set(P.neckPitch * 0.3 - P.jaw * 0.25, P.neckYaw * 0.35, 0);
		for(let i = 0; i < 5; i++) B['t' + i].rotation.y = Math.sin(t * 1.6 - i * 0.6) * 0.09 + P.tailSwing * (0.16 + i * 0.035);
		this.rig.mat.emissiveIntensity = this.flash > 0 ? 1.6 : 0.16 + P.throat * 0.45 + Math.sin(t * 3) * 0.03;
		this.mouthLight.intensity = P.throat * 140;
		if(P.flap > 0.5) this.wingTips.forEach((q, i) => { q[0].getWorldPosition(_a); q[1].getWorldPosition(_b); this.wingTrail[i].push(_b, _a); });
		if(P.throat > 0.3 && Math.random() < 0.7){ this.mouthPos(); G.fx.fire(_m.x, _m.y, _m.z, 1, 0.9, { smoke: false }); }
		if(this.vulnerable > 0){ this.vulnerable -= dt; if(Math.random() < 0.3) G.fx.glow(this.pos.x + rand(-2, 2), rand(1, 4), this.pos.z + rand(-2, 2), { vy: 2, life: 0.5, size: 0.5, size2: 0.05, color: PAL.gold, color2: PAL.orange, drag: 0 }); }
		const k = this.hp / this.maxHp, ph = k < 0.33 ? 3 : k < 0.66 ? 2 : 1;
		if(ph > this.phase && !this.dead){ this.phase = ph; this.cancel(); this.pendingRoar = true; }
	}
	build(){
		const r = makeRigged('dragon', { glow: 0.16 });
		if(r){ this.buildRig(r); return; }
		const b = this.body;
		const st = tex('scales.jpg').clone(); st.needsUpdate = true; st.repeat.set(3, 2);
		const scale = glowVeins(new THREE.MeshStandardMaterial({ map: st, color: 0xffffff, roughness: 0.5, metalness: 0.1, emissive: 0x5a1206, emissiveIntensity: 0.9 }), 2.6);
		const belly = std(0xff8a2a, { emissive: 0xff5a10, emissiveIntensity: 1.1, roughness: 0.5 });
		const bone = std(0x2a1410, { roughness: 0.5 }), horn = std(0x1a1210, { roughness: 0.35, metalness: 0.3 });
		const wt = tex('lava.jpg').clone(); wt.needsUpdate = true; wt.repeat.set(0.22, 0.22);
		this.membrane = new THREE.MeshStandardMaterial({ map: wt, color: 0xff8a50, emissiveMap: wt, emissive: 0xff5a1a, emissiveIntensity: 0.75, roughness: 0.7, side: THREE.DoubleSide });
		this.bellyMat = belly;
		const S = (r, mat, x, y, z, parent, sx, sy, sz) => { const m = M(new THREE.SphereGeometry(r, 16, 12), mat, x, y, z, parent); m.scale.set(sx || 1, sy || 1, sz || 1); return m; };

		this.torso = piv(b, 0, 2.5, 0);
		S(1, scale, 0, 0, 0, this.torso, 1.25, 1.15, 2.3);
		S(0.9, scale, 0, 0.25, 1.3, this.torso, 1.15, 1.1, 1.2);
		S(0.85, belly, 0, -0.45, 0.3, this.torso, 0.95, 0.75, 2.1);
		for(let i = 0; i < 7; i++) M(new THREE.ConeGeometry(0.16, 0.6 - i * 0.03, 4), horn, 0, 1.2 - Math.abs(i - 2) * 0.05, 1.6 - i * 0.6, this.torso).rotation.x = -0.35;

		// neck → head
		this.neck = [];
		let p = piv(this.torso, 0, 0.75, 2.0);
		for(let i = 0; i < 6; i++){
			S(0.62 - i * 0.045, scale, 0, 0, 0.25, p, 1, 1, 1.25);
			S(0.4 - i * 0.03, belly, 0, -0.26, 0.3, p, 0.9, 0.6, 1.2);
			if(i % 2 === 0) M(new THREE.ConeGeometry(0.11, 0.42, 4), horn, 0, 0.6 - i * 0.04, 0.2, p).rotation.x = -0.4;
			this.neck.push(p); p = piv(p, 0, 0, 0.62);
		}
		this.head = p;
		S(0.62, scale, 0, 0.1, 0.25, p, 1, 0.82, 1.15);
		const snout = M(new THREE.CylinderGeometry(0.26, 0.5, 1.25, 10), scale, 0, 0.02, 1.15, p); snout.rotation.x = Math.PI / 2; snout.scale.set(1.15, 1, 0.72);
		S(0.2, scale, 0.17, 0.2, 1.72, p, 1, 0.8, 1); S(0.2, scale, -0.17, 0.2, 1.72, p, 1, 0.8, 1);
		for(const s of [-1, 1]){
			M(new THREE.SphereGeometry(0.11, 10, 8), lit(0xffd23a, 5), s * 0.42, 0.3, 0.72, p);
			const h1 = M(new THREE.ConeGeometry(0.17, 1.5, 7), horn, s * 0.42, 0.62, -0.5, p); h1.rotation.set(-1.15, 0, -s * 0.25);
			const h2 = M(new THREE.ConeGeometry(0.11, 0.8, 6), horn, s * 0.62, 0.22, -0.25, p); h2.rotation.set(-1.3, 0, -s * 0.7);
			const br = M(new THREE.ConeGeometry(0.09, 0.4, 5), horn, s * 0.5, 0.46, 0.5, p); br.rotation.set(-0.6, 0, -s * 0.3);
			for(let i = 0; i < 5; i++) M(new THREE.ConeGeometry(0.045, 0.2, 5), std(0xfff0d8), s * (0.34 - i * 0.03), -0.2, 0.8 + i * 0.2, p).rotation.x = Math.PI;
		}
		this.jaw = piv(p, 0, -0.2, 0.25);
		const lj = M(new THREE.CylinderGeometry(0.2, 0.42, 1.35, 10), scale, 0, -0.08, 0.85, this.jaw); lj.rotation.x = Math.PI / 2; lj.scale.set(1.1, 1, 0.5);
		for(const s of [-1, 1]) for(let i = 0; i < 4; i++) M(new THREE.ConeGeometry(0.04, 0.18, 5), std(0xfff0d8), s * (0.3 - i * 0.03), 0.08, 0.75 + i * 0.22, this.jaw);
		this.throat = M(new THREE.SphereGeometry(0.3, 10, 8), lit(0xffb030, 0.01), 0, -0.05, 0.6, p); this.throat.castShadow = false;
		this.mouth = piv(p, 0, -0.1, 1.75);
		this.mouthLight = new THREE.PointLight(0xff7a1a, 0, 22, 1.6); this.mouth.add(this.mouthLight);

		// tail
		this.tailSegs = [];
		p = piv(this.torso, 0, 0.1, -2.1);
		for(let i = 0; i < 11; i++){
			S(0.78 - i * 0.062, scale, 0, 0, -0.3, p, 1, 0.9, 1.3);
			if(i % 2 === 0) M(new THREE.ConeGeometry(0.1, 0.42 - i * 0.02, 4), horn, 0, 0.6 - i * 0.05, -0.3, p).rotation.x = 0.4;
			this.tailSegs.push(p); p = piv(p, 0, -0.04, -0.72);
		}
		const spade = M(new THREE.ConeGeometry(0.5, 1.2, 4), horn, 0, 0, -0.5, p); spade.rotation.x = -Math.PI / 2; spade.scale.set(1, 1, 0.35);
		this.tailTip = p;

		// legs
		this.legs = [];
		for(const [sx, z, front] of [[-1, 1.35, 1], [1, 1.35, 1], [-1, -1.35, 0], [1, -1.35, 0]]){
			const hip = piv(this.torso, sx * 1.05, -0.2, z);
			S(0.55, scale, 0, -0.35, 0, hip, 0.8, 1.35, 1);
			const knee = piv(hip, 0, -1.0, front ? 0.1 : -0.15);
			M(new THREE.CylinderGeometry(0.2, 0.3, 1.15, 8), scale, 0, -0.5, 0, knee);
			const foot = M(new THREE.BoxGeometry(0.55, 0.26, 0.85), scale, 0, -1.12, 0.22, knee);
			for(let i = -1; i <= 1; i++) M(new THREE.ConeGeometry(0.08, 0.38, 5), horn, i * 0.18, -1.16, 0.75, knee).rotation.x = Math.PI / 2;
			this.legs.push({ hip, knee, phase: (sx > 0 ? 0 : Math.PI) + (front ? 0 : Math.PI) });
		}

		// wings: an inner and an outer panel that fold against each other
		this.wings = [];
		for(const s of [-1, 1]){
			const root = piv(this.torso, s * 0.75, 0.85, 0.75); root.scale.x = s;
			const flat = piv(root, 0, 0, 0); flat.rotation.x = Math.PI / 2;
			const sh1 = new THREE.Shape(); sh1.moveTo(0, 0.5); sh1.lineTo(3.6, 1.3); sh1.lineTo(3.7, 0.4); sh1.lineTo(3.2, -1.7); sh1.lineTo(1.9, -1.5); sh1.lineTo(1.3, -2.4); sh1.lineTo(0, -1.6); sh1.closePath();
			M(new THREE.ShapeGeometry(sh1), this.membrane, 0, 0, 0, flat);
			const armB = M(new THREE.CylinderGeometry(0.11, 0.17, 3.75, 6), bone, 1.8, 0.9, 0, flat); armB.rotation.z = -Math.PI / 2 + 0.22;
			const outer = piv(flat, 3.6, 1.0, 0);
			const sh2 = new THREE.Shape(); sh2.moveTo(0, 0.3); sh2.lineTo(4.4, 0.9); sh2.lineTo(3.4, -0.5); sh2.lineTo(3.6, -2.0); sh2.lineTo(2.2, -1.6); sh2.lineTo(1.9, -3.1); sh2.lineTo(0.8, -2.2); sh2.lineTo(-0.4, -2.7); sh2.lineTo(0.1, -0.6); sh2.closePath();
			M(new THREE.ShapeGeometry(sh2), this.membrane, 0, 0, 0, outer);
			for(const [ex, ey] of [[4.4, 0.9], [3.6, -2.0], [1.9, -3.1]]){ const len = Math.hypot(ex, ey), f = M(new THREE.CylinderGeometry(0.04, 0.09, len, 5), bone, ex / 2, ey / 2, 0.01, outer); f.rotation.z = Math.atan2(ey, ex) - Math.PI / 2; }
			M(new THREE.ConeGeometry(0.12, 0.5, 5), horn, 0, 0.45, 0, outer);
			this.wings.push({ root, outer, s });
		}
		this.wingTrail = [G.fx.trail('#ff8a2a', 14), G.fx.trail('#ff8a2a', 14)];

		b.scale.multiplyScalar(1.45);
		this.P = { flap: 0.25, flapSpeed: 2.2, fold: 0.9, neckPitch: 0, neckYaw: 0, jaw: 0.05, tailSwing: 0, pitch: 0, throat: 0, crouch: 0 };
		this.T = Object.assign({}, this.P);
		this.phase = 1; this.vulnerable = 0; this.flying = false; this.noHover = true; this.walkT = 0; this.isBoss = true; this.spin = 0;
		this.cd = 2.2; this.combo = null;
		G.ui.setBoss(this);
	}
	dispose(){ super.dispose(); if(G.ui.boss === this) G.ui.setBoss(null); }
	onDeath(){ for(let i = 0; i < 6; i++) setTimeout(() => G.fx.explosion(this.pos.x + rand(-3, 3), rand(0.5, 4), this.pos.z + rand(-3, 3), 1.6), i * 110); G.ui.toast('Ignaroth is slain'); }
	onHurt(dmg, info){ if(this.vulnerable > 0) dmg *= 1.5; return dmg; }
	mouthPos(out){ return this.mouth.getWorldPosition(out || _m); }

	/* ------------------------------------------------------------ look */
	animate(dt){
		if(this.rig){ this.animateRig(dt); return; }
		const P = this.P, T = this.T, t = this.age;
		for(const k in T) P[k] = damp(P[k], T[k], 7, dt);
		const sp = Math.hypot(this.vel.x, this.vel.z); this.walkT += dt * (1.2 + sp * 0.9);
		const air = this.pos.y > 0.4;
		this.torso.position.y = 2.5 - P.crouch + (air ? Math.sin(t * P.flapSpeed * 2 + 1) * 0.25 : Math.abs(Math.sin(this.walkT)) * 0.08);
		this.torso.rotation.x = P.pitch + (air ? -0.15 : 0); this.torso.rotation.y = this.spin;
		const breathe = Math.sin(t * 1.6) * 0.03;
		this.neck.forEach((n, i) => { n.rotation.x = (i < 2 ? -0.46 : i < 4 ? 0.04 : 0.3) + P.neckPitch * (i < 3 ? 0.3 : 0.12) + breathe; n.rotation.y = P.neckYaw / 6 + Math.sin(t * 1.3 - i * 0.5) * 0.03; });
		this.head.rotation.x = 0.25 + P.neckPitch * 0.25; this.jaw.rotation.x = P.jaw;
		this.throat.material.emissiveIntensity = 0.01 + P.throat * 6; this.bellyMat.emissiveIntensity = 1.1 + P.throat * 2.5 + Math.sin(t * 3) * 0.15; this.mouthLight.intensity = P.throat * 140;
		this.tailSegs.forEach((n, i) => { n.rotation.y = Math.sin(t * 1.6 - i * 0.45) * 0.1 + P.tailSwing * (0.12 + i * 0.02); n.rotation.x = (i < 3 ? -0.1 : 0.06) + (air ? 0.05 : 0); });
		for(const l of this.legs){
			if(air){ l.hip.rotation.x = damp(l.hip.rotation.x, 0.9, 6, dt); l.knee.rotation.x = damp(l.knee.rotation.x, -1.2, 6, dt); }
			else { const s = Math.sin(this.walkT + l.phase) * Math.min(1, sp * 0.4); l.hip.rotation.x = s * 0.55; l.knee.rotation.x = -Math.max(0, Math.cos(this.walkT + l.phase)) * 0.5 * Math.min(1, sp * 0.4); }
		}
		const fl = Math.sin(t * P.flapSpeed * 2);
		this.wings.forEach((w, i) => {
			w.root.rotation.z = 0.25 + fl * P.flap - P.fold * 0.2; w.root.rotation.y = -P.fold * 0.75;
			w.outer.rotation.z = -P.fold * 1.9 + (fl * P.flap * 0.7 - 0.15);
			if(P.flap > 0.5){ w.outer.localToWorld(_a.set(4.4, 0.9, 0)); w.outer.localToWorld(_b.set(1.9, -3.1, 0)); this.wingTrail[i].push(_b, _a); }
		});
		if(P.throat > 0.3 && Math.random() < 0.7){ this.mouthPos(); G.fx.fire(_m.x, _m.y, _m.z, 1, 0.9, { smoke: false }); }
		if(this.vulnerable > 0){ this.vulnerable -= dt; if(Math.random() < 0.3) G.fx.glow(this.pos.x + rand(-2, 2), rand(1, 4), this.pos.z + rand(-2, 2), { vy: 2, life: 0.5, size: 0.5, size2: 0.05, color: PAL.gold, color2: PAL.orange, drag: 0 }); }
		// phases
		const k = this.hp / this.maxHp, ph = k < 0.33 ? 3 : k < 0.66 ? 2 : 1;
		if(ph > this.phase && !this.dead){ this.phase = ph; this.cancel(); this.pendingRoar = true; }
	}

	/* ------------------------------------------------------------ brain */
	ai(dt){
		const q = this.toPlayer();
		if(this.pos.y > 0.05){ this.run(this.land()); return; }
		this.T.flap = 0.12; this.T.flapSpeed = 1.6; this.T.fold = 0.9; this.T.neckPitch = 0; this.T.jaw = 0.05; this.T.throat = 0; this.T.tailSwing = 0; this.T.pitch = 0; this.T.crouch = 0;
		this.T.neckYaw = clamp(angDiff(this.yaw, q.ang), -1, 1) * 1.2;
		this.face(q.ang, 1.7, dt);
		const f = this.forward();
		if(q.d > 13 && this.vulnerable <= 0) this.move(f.x, f.z, this.speed * (this.phase >= 2 ? 1.3 : 1), dt, 2.5); else this.move(0, 0, 0, dt, 4);
		if(this.pendingRoar){ this.pendingRoar = false; this.run(this.roar()); return; }
		if(this.cd <= 0 && this.vulnerable <= 0) this.run(this[this.pick(q.d)]());
	}
	pick(d){
		if(this.combo && this.combo.length) return this.combo.shift();
		if(this.combo){ this.combo = null; }
		const close = d < 12, far = d > 24, ph = this.phase;
		if(ph >= 3 && Math.random() < 0.42){
			const cs = close ? [['tail', 'breath', 'dive'], ['tempest', 'tail', 'breath']] : [['dive', 'breath'], ['scorch', 'barrage'], ['scorch', 'dive', 'breath']];
			this.combo = cs[Math.floor(Math.random() * cs.length)].slice(); this.comboEnd = true;
			return this.combo.shift();
		}
		const pool = [], add = (n, w) => { for(let i = 0; i < w; i++) pool.push(n); };
		if(close){ add('tail', 5); add('breath', 4); add('tempest', ph >= 2 ? 2 : 1); }
		else if(far){ add('dive', 5); add('barrage', 3); add('meteor', ph >= 2 ? 2 : 0); add('breath', 2); add('scorch', ph >= 2 ? 3 : 1); }
		else { add('breath', 4); add('dive', 3); add('barrage', 3); add('tail', 2); add('scorch', ph >= 2 ? 2 : 0); }
		if(ph >= 2) add('erupt', 2);
		return pool[Math.floor(Math.random() * pool.length)];
	}
	done(cd, vuln){
		this.cd = (cd || 1.4) * (this.phase >= 3 ? 0.6 : this.phase >= 2 ? 0.8 : 1);
		if(vuln) this.vulnerable = Math.max(this.vulnerable, vuln);
		if(this.comboEnd && this.combo && !this.combo.length){ this.comboEnd = false; this.combo = null; this.vulnerable = Math.max(this.vulnerable, 1.8); }
		else if(this.combo && this.combo.length) this.cd = 0.25;
	}
	*fly(h, time){ const y0 = this.pos.y; let t = 0; this.T.flap = 0.95; this.T.flapSpeed = 3.4; this.T.fold = 0; this.T.crouch = 0; while(t < time){ const dt = yield; t += dt; const k = Math.min(1, t / time); this.pos.y = lerp(y0, h, k * k * (3 - 2 * k)); if(this.pos.y < 3 && Math.random() < 0.6){ const a = rand(0, TAU); G.fx.puff(this.pos.x + Math.cos(a) * 3, 0.2, this.pos.z + Math.sin(a) * 3, { vx: Math.cos(a) * 5, vy: 1, vz: Math.sin(a) * 5, life: 0.8, size: 0.8, size2: 2.4, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.4 }); } } }
	*land(){ yield* this.fly(0, 0.8); this.T.flap = 0.12; this.T.fold = 0.9; G.fx.shake(0.4); G.fx.ring(this.pos.x, this.pos.z, 1, 7, 0.4, '#d9b08a'); this.cd = Math.max(this.cd, 0.5); }

	/* ------------------------------------------------------------ attacks */
	*breath(){
		this.vel.set(0, 0, 0); const q = this.toPlayer();
		const R = 22, ARC = 0.95;
		const tl = this.tele('cone', { x: this.pos.x, z: this.pos.z, r: R, ang: Math.PI / 2 - this.yaw, arc: ARC }, 0.9);
		this.T.neckPitch = -1.3; this.T.jaw = 0.1; this.T.throat = 1; this.T.crouch = 0.3;
		let t = 0; while(t < 0.9){ const dt = yield; t += dt; this.face(this.toPlayer().ang, 2.2, dt); tl.group.rotation.y = this.yaw - Math.PI / 2; }
		this.T.neckPitch = 0.75; this.T.jaw = 0.85; G.fx.shake(0.3);
		t = 0; let tick = 0; const dur = this.phase >= 2 ? 2.4 : 1.9;
		while(t < dur){
			const dt = yield; t += dt; tick -= dt;
			this.face(this.toPlayer().ang, 0.75, dt);
			const sweep = Math.sin(t * 2.4) * 0.3; this.T.neckYaw = sweep * 2;
			const a = this.yaw + sweep, m = this.mouthPos();
			for(let i = 0; i < 7; i++){
				const aa = a + rand(-ARC / 2, ARC / 2) * 0.8, sp = rand(16, 26);
				G.fx.glow(m.x, m.y, m.z, { vx: Math.sin(aa) * sp, vy: rand(-3.2, -0.5), vz: Math.cos(aa) * sp, life: rand(0.45, 0.75), size: rand(0.8, 1.4), size2: rand(2.6, 4.2), color: Math.random() < 0.3 ? PAL.hot : PAL.yellow, color2: PAL.red, alpha: 0.26, drag: 0.9, grav: -2, turb: 6 });
			}
			if(Math.random() < 0.5) G.fx.puff(m.x + Math.sin(a) * 6, 1.5, m.z + Math.cos(a) * 6, { vx: Math.sin(a) * 6, vy: 2, vz: Math.cos(a) * 6, life: 1.4, size: 1.5, size2: 5, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.3 });
			G.fx.flash(this.pos.x + Math.sin(a) * 7, 2, this.pos.z + Math.cos(a) * 7, '#ff7a1a', 90, 0.15);
			if(tick <= 0){
				tick = 0.14;
				const p = this.toPlayer();
				if(p.d < R && Math.abs(angDiff(a, p.ang)) < ARC / 2 && G.player.pos.y < 3.5) G.player.hurt(34 * this.dmgMul, { from: this, burn: 3, kb: { x: Math.sin(a) * 2.5, z: Math.cos(a) * 2.5 } });
				if(Math.random() < 0.35){ const rr = rand(5, R - 2), aa = a + rand(-ARC / 2, ARC / 2); firePatch(this.pos.x + Math.sin(aa) * rr, this.pos.z + Math.cos(aa) * rr, 1.3, 3.5, 40 * this.dmgMul); }
			}
		}
		this.T.throat = 0; this.T.jaw = 0.05; this.T.neckPitch = 0; this.T.neckYaw = 0;
		yield* this.wait(0.5); this.done(1.6, 0.6);
	}
	*tail(){
		this.vel.set(0, 0, 0);
		this.tele('circle', { x: this.pos.x, z: this.pos.z, r: 12 }, 0.75);
		this.T.tailSwing = -2.2; this.T.crouch = 0.35;
		yield* this.wait(0.75);
		this.T.tailSwing = 2.4; let t = 0, hit = false; const y0 = this.yaw, dir = Math.random() < 0.5 ? 1 : -1;
		try {
			while(t < 0.5){
				const dt = yield; t += dt; this.yaw = y0 + dir * TAU * Math.min(1, t / 0.5);
				this.tailTip.getWorldPosition(_a); G.fx.fire(_a.x, _a.y, _a.z, 3, 1.4); G.fx.embers(_a.x, _a.y, _a.z, 2, 6);
				if(!hit){ const p = this.toPlayer(); if(p.d < 12 && G.player.pos.y < 2.2) hit = G.player.hurt(160 * this.dmgMul, { from: this, kb: { x: p.dx / (p.d || 1) * 16, z: p.dz / (p.d || 1) * 16, y: 6 } }); }
			}
		} finally { this.yaw = y0; }
		G.fx.ring(this.pos.x, this.pos.z, 2, 12.5, 0.4, '#ff9a3a'); G.fx.shake(0.4);
		this.T.tailSwing = 0; this.T.crouch = 0; yield* this.wait(0.45); this.done(1.3, 0.5);
	}
	*dive(){
		this.vel.set(0, 0, 0); this.T.crouch = 0.6; yield* this.wait(0.3);
		yield* this.fly(15, 0.9);
		const P = G.player, R = 7;
		const h = blast(P.pos.x, P.pos.z, R, 1.35, 230 * this.dmgMul, this, { follow: P.pos, lock: 0.4, launch: 11, burn: 3, tall: 4 });
		this.teles.push(h.tele);
		let t = 0; this.T.pitch = 0.5;
		while(t < 1.0){ const dt = yield; t += dt; this.pos.x = damp(this.pos.x, h.x, 2.5, dt); this.pos.z = damp(this.pos.z, h.z, 2.5, dt); this.face(this.toPlayer().ang, 3, dt); }
		const sx = this.pos.x, sz = this.pos.z, sy = this.pos.y; t = 0; this.T.pitch = 1.0; this.T.fold = 1; this.T.flap = 0.05;
		while(t < 0.33){ const dt = yield; t += dt; const k = Math.min(1, t / 0.33); this.pos.set(lerp(sx, h.x, k), lerp(sy, 0, k * k), lerp(sz, h.z, k)); G.fx.fire(this.pos.x, this.pos.y + 2, this.pos.z, 4, 2.2); }
		this.pos.y = 0; this.T.pitch = 0; G.fx.explosion(this.pos.x, 0.5, this.pos.z, 2.6); G.fx.shake(1.2);
		for(let i = 0; i < 10; i++){ const a = i / 10 * TAU; this.shoot({ x: this.pos.x + Math.sin(a) * 3, y: 0.8, z: this.pos.z + Math.cos(a) * 3, vx: Math.sin(a) * 11, vz: Math.cos(a) * 11, r: 0.4, dmg: 70, burn: 2, life: 2.2 }); }
		this.T.crouch = 0.7; this.T.fold = 0.6; yield* this.wait(0.5); this.done(1.6, 1.7);
	}
	*barrage(){
		this.vel.set(0, 0, 0); yield* this.fly(7, 0.7);
		const n = this.phase >= 2 ? 7 : 5, suns = [];
		const geo = new THREE.IcosahedronGeometry(1, 2);
		try {
			for(let i = 0; i < n; i++){ const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc24a').multiplyScalar(3) })); m.scale.setScalar(0.01); G.scene.add(m); suns.push(m); }
			let t = 0;
			while(t < 1.1){ const dt = yield; t += dt; this.face(this.toPlayer().ang, 2.5, dt); suns.forEach((m, i) => { const a = this.yaw + Math.PI / 2 + (i / (n - 1) - 0.5) * 2.6; m.position.set(this.pos.x + Math.sin(a) * 6 * Math.sign(i - (n - 1) / 2 || 1) * 0 + Math.cos(this.yaw) * (i - (n - 1) / 2) * 2.2, this.pos.y + 5.5 - Math.abs(i - (n - 1) / 2) * 0.6, this.pos.z - Math.sin(this.yaw) * (i - (n - 1) / 2) * 2.2); m.scale.setScalar(Math.min(0.75, t * 0.8)); G.fx.fire(m.position.x, m.position.y, m.position.z, 1, 1.2, { smoke: false }); }); }
			for(const m of suns){
				const P = G.player, lead = 0.35, dx = P.pos.x + P.vel.x * lead - m.position.x, dy = P.pos.y + 0.6 - m.position.y, dz = P.pos.z + P.vel.z * lead - m.position.z, d = Math.hypot(dx, dy, dz) || 1, sp = 22;
				this.shoot({ x: m.position.x, y: m.position.y, z: m.position.z, vx: dx / d * sp, vy: dy / d * sp, vz: dz / d * sp, grav: 0.001, r: 0.7, dmg: 95, burn: 2.5, life: 4, color: '#ffc24a', onLand: (s) => { G.fx.explosion(s.pos.x, 0.3, s.pos.z, 1.1); firePatch(s.pos.x, s.pos.z, 1.8, 3.5, 40 * this.dmgMul); const p = G.player; if(Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) < 2.6 && p.pos.y < 2.5) p.hurt(60 * this.dmgMul, { from: this, burn: 2 }); } });
				G.scene.remove(m); m.material.dispose(); m.visible = false;
				let w = 0.26; while(w > 0){ const dt = yield; w -= dt; this.face(this.toPlayer().ang, 2.5, dt); suns.forEach(s2 => { if(s2.visible) G.fx.fire(s2.position.x, s2.position.y, s2.position.z, 1, 1.2, { smoke: false }); }); }
			}
		} finally { for(const m of suns) if(m.visible){ G.scene.remove(m); m.material.dispose(); } geo.dispose(); }
		yield* this.land(); this.done(1.5, 0.8);
	}
	*meteor(){
		this.vel.set(0, 0, 0); this.T.neckPitch = -1.5; this.T.jaw = 0.9; this.T.throat = 1;
		const star = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb030').multiplyScalar(3.2) })); G.scene.add(star);
		let fired = false;
		try {
			let t = 0;
			while(t < 1.5){ const dt = yield; t += dt; this.face(this.toPlayer().ang, 2, dt); const m = this.mouthPos(); star.position.set(m.x + Math.sin(this.yaw) * 0.8, m.y + 0.8, m.z + Math.cos(this.yaw) * 0.8); star.scale.setScalar(0.2 + t * 1.0); G.fx.fire(star.position.x, star.position.y, star.position.z, 2, 1 + t); const a = rand(0, TAU); G.fx.glow(star.position.x + Math.cos(a) * 4, star.position.y + rand(-2, 2), star.position.z + Math.sin(a) * 4, { vx: -Math.cos(a) * 8, vz: -Math.sin(a) * 8, life: 0.45, size: 0.4, size2: 0.05, color: PAL.yellow, color2: PAL.red, drag: 0 }); }
			const P = G.player, tx = P.pos.x + P.vel.x * 0.5, tz = P.pos.z + P.vel.z * 0.5, T = 1.25, g = 16;
			const s0 = star.position; fired = true; G.scene.remove(star);
			const h = blast(tx, tz, 6, T, 240 * this.dmgMul, this, { launch: 10, burn: 4, leave: 6, tall: 4 }); this.teles.push(h.tele);
			this.shoot({ x: s0.x, y: s0.y, z: s0.z, vx: (tx - s0.x) / T, vy: (0 - s0.y) / T + 0.5 * g * T, vz: (tz - s0.z) / T, grav: g, r: 1.7, dmg: 0, life: T + 0.2, color: '#ffb030', unblockable: true });
			this.T.neckPitch = 0.6; this.T.throat = 0; G.fx.shake(0.4);
			yield* this.wait(T + 0.3);
		} finally { if(!fired) G.scene.remove(star); star.material.dispose(); star.geometry.dispose(); }
		this.T.neckPitch = 0; this.T.jaw = 0.05; this.done(1.8, 0.7);
	}
	*tempest(){
		this.vel.set(0, 0, 0); this.T.fold = 0; this.T.crouch = 0.2;
		this.tele('circle', { x: this.pos.x, z: this.pos.z, r: 13 }, 0.6, '#ffb86a');
		yield* this.wait(0.6);
		for(let n = 0; n < 3; n++){
			this.T.flap = 1.25; this.T.flapSpeed = 5; G.fx.shake(0.3);
			const p = this.toPlayer();
			if(p.d < 13) G.player.hurt(35 * this.dmgMul, { from: this, kb: { x: p.dx / (p.d || 1) * 15, z: p.dz / (p.d || 1) * 15, y: 4 } });
			for(let i = 0; i < 30; i++){ const a = rand(0, TAU), r = rand(2, 5); G.fx.puff(this.pos.x + Math.sin(a) * r, rand(0.2, 2.5), this.pos.z + Math.cos(a) * r, { vx: Math.sin(a) * 16, vy: rand(0, 2), vz: Math.cos(a) * 16, life: 0.7, size: 0.8, size2: 2.6, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.3, drag: 2 }); }
			G.fx.ring(this.pos.x, this.pos.z, 2, 13, 0.45, '#ffb86a');
			const k = 8 + this.phase * 2, off = rand(0, TAU);
			for(let i = 0; i < k; i++){ const a = off + i / k * TAU; this.shoot({ x: this.pos.x + Math.sin(a) * 3, y: 1.1, z: this.pos.z + Math.cos(a) * 3, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, r: 0.24, dmg: 40, burn: 1.5, life: 2.5 }); }
			yield* this.wait(0.5);
		}
		this.T.flap = 0.12; this.T.fold = 0.9; this.T.crouch = 0; yield* this.wait(0.3); this.done(1.4, 0.5);
	}
	*scorch(){
		this.vel.set(0, 0, 0); yield* this.fly(6, 0.7);
		const q = this.toPlayer(), dx = q.dx / (q.d || 1), dz = q.dz / (q.d || 1), len = Math.min(52, q.d + 20);
		this.yaw = q.ang; this.tele('line', { x: this.pos.x, z: this.pos.z, len, w: 4.4, ang: q.ang }, 0.9);
		this.T.neckPitch = 0.9; this.T.throat = 1; this.T.jaw = 0.8; this.T.pitch = 0.25;
		yield* this.wait(0.9);
		let t = 0, drop = 0; const dur = len / 27; this.noCollide = true;
		try {
			while(t < dur){
				const dt = yield; t += dt; this.vel.x = dx * 27; this.vel.z = dz * 27; drop -= dt;
				const m = this.mouthPos(); for(let i = 0; i < 4; i++) G.fx.glow(m.x, m.y, m.z, { vx: rand(-2, 2), vy: -rand(10, 16), vz: rand(-2, 2), life: 0.5, size: 1.2, size2: 3, color: PAL.yellow, color2: PAL.red, alpha: 0.3, drag: 0.5, turb: 4 });
				if(drop <= 0){ drop = 0.06; firePatch(this.pos.x, this.pos.z, 2.1, 5, 45 * this.dmgMul); const p = G.player; if(Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 2.6 && p.pos.y < 3) p.hurt(70 * this.dmgMul, { from: this, burn: 3 }); }
				if(Math.hypot(this.pos.x, this.pos.z) > ARENA_R - 3) break;
			}
		} finally { this.noCollide = false; this.vel.set(0, 0, 0); this.T.neckPitch = 0; this.T.throat = 0; this.T.jaw = 0.05; this.T.pitch = 0; }
		yield* this.land(); this.done(1.4, 0.8);
	}
	*erupt(){
		this.vel.set(0, 0, 0); this.T.neckPitch = -1.2; this.T.jaw = 0.7; this.T.crouch = 0.4; G.fx.shake(0.5);
		const P = G.player, n = 7 + this.phase * 2;
		for(let i = 0; i < n; i++){
			const near = i % 3 === 0, a = rand(0, TAU), r = near ? rand(0, 3.5) : rand(4, 20);
			const x = clamp(P.pos.x + Math.sin(a) * r, -ARENA_R + 3, ARENA_R - 3), z = clamp(P.pos.z + Math.cos(a) * r, -ARENA_R + 3, ARENA_R - 3);
			const h = blast(x, z, 2.6, 1.0 + i * 0.09, 130 * this.dmgMul, this, { pillar: true, launch: 9, burn: 3, leave: 2.5 }); this.teles.push(h.tele);
			yield* this.wait(0.07);
		}
		yield* this.wait(1.4); this.T.neckPitch = 0; this.T.jaw = 0.05; this.T.crouch = 0; this.done(1.5, 0.6);
	}
	*roar(){
		this.vel.set(0, 0, 0); this.T.neckPitch = -1.7; this.T.jaw = 1.0; this.T.fold = 0; this.T.flap = 0.5; this.T.throat = 1;
		G.ui.toast(this.phase === 2 ? 'Ignaroth’s fury wakes the vents' : 'Ignaroth burns white-hot');
		yield* this.wait(0.5);
		for(let k = 0; k < 3; k++){ G.fx.ring(this.pos.x, this.pos.z, 2, 30, 0.7, '#ffcf6a'); G.fx.shake(0.9); const p = this.toPlayer(); if(p.d < 30) G.player.kb.set(p.dx / (p.d || 1) * 14, 0, p.dz / (p.d || 1) * 14); yield* this.wait(0.3); }
		for(let i = 0; i < 9 + this.phase * 2; i++){ const a = rand(0, TAU), r = Math.sqrt(Math.random()) * (ARENA_R - 4); const h = blast(Math.sin(a) * r, Math.cos(a) * r, 3, 1.3 + i * 0.12, 140 * this.dmgMul, this, { launch: 8, burn: 3, leave: 3 }); this.teles.push(h.tele); }
		yield* this.wait(1.2); this.T.neckPitch = 0; this.T.jaw = 0.05; this.T.fold = 0.9; this.T.flap = 0.12; this.T.throat = 0; this.done(1.2);
	}
}
const _m = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

TYPES.fireDragon = { id: 'fireDragon', name: 'Ignaroth, The Inferno Dragon', cls: Ignaroth, hp: 15000, radius: 3.8, height: 6.2, speed: 3.6, flies: true, hover: 0, weight: 30, boss: true };
