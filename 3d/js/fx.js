// Effects: GPU point particles (additive glow + soft smoke), shock rings, ground telegraphs,
// pooled flash lights, weapon trail ribbons, floating damage numbers and screen shake.
import * as THREE from 'three';
import { G, rand, clamp, TAU } from './core.js';

/* ------------------------------------------------------------------ particles */
const VERT = `
attribute float aSize; attribute vec4 aColor;
varying vec4 vColor; uniform float uScale;
void main(){
	vColor = aColor;
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	gl_PointSize = aSize * uScale / max(0.1, -mv.z);
	gl_Position = projectionMatrix * mv;
}`;
const FRAG_ADD = `
varying vec4 vColor;
void main(){
	float d = length(gl_PointCoord - 0.5) * 2.0;
	float a = smoothstep(1.0, 0.0, d); a = a * a;
	float core = smoothstep(0.35, 0.0, d);
	gl_FragColor = vec4(vColor.rgb * (1.0 + core * 0.35) * a * vColor.a, 1.0);
}`;
const FRAG_SMOKE = `
varying vec4 vColor;
void main(){
	float d = length(gl_PointCoord - 0.5) * 2.0;
	float a = smoothstep(1.0, 0.15, d);
	gl_FragColor = vec4(vColor.rgb, a * vColor.a);
}`;

class Particles {
	constructor(max, additive){
		this.max = max; this.n = 0;
		this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
		this.vel = new Float32Array(max * 3);
		this.d = new Float32Array(max * 12);   // life, maxLife, size0, size1, r1, g1, b1, drag, grav, turb, alpha, seed
		this.c0 = new Float32Array(max * 3);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
		g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
		g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
		this.mat = new THREE.ShaderMaterial({
			vertexShader: VERT, fragmentShader: additive ? FRAG_ADD : FRAG_SMOKE,
			uniforms: { uScale: { value: 600 } },
			transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
		});
		this.points = new THREE.Points(g, this.mat);
		this.points.frustumCulled = false;
		this.points.renderOrder = additive ? 20 : 19;
		this.geo = g;
	}
	/* o: x y z vx vy vz life size size2 color color2 alpha drag grav turb */
	emit(o){
		if(this.n >= this.max) return;
		const i = this.n++, i3 = i * 3, i12 = i * 12;
		this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
		this.vel[i3] = o.vx || 0; this.vel[i3 + 1] = o.vy || 0; this.vel[i3 + 2] = o.vz || 0;
		const c0 = o.color, c1 = o.color2 || o.color;
		this.c0[i3] = c0.r; this.c0[i3 + 1] = c0.g; this.c0[i3 + 2] = c0.b;
		const d = this.d;
		d[i12] = d[i12 + 1] = o.life || 0.6;
		d[i12 + 2] = o.size || 0.3; d[i12 + 3] = o.size2 == null ? 0 : o.size2;
		d[i12 + 4] = c1.r; d[i12 + 5] = c1.g; d[i12 + 6] = c1.b;
		d[i12 + 7] = o.drag == null ? 1.5 : o.drag; d[i12 + 8] = o.grav || 0; d[i12 + 9] = o.turb || 0;
		d[i12 + 10] = o.alpha == null ? 1 : o.alpha; d[i12 + 11] = Math.random() * 100;
	}
	update(dt, t){
		const { pos, vel, d, col, size, c0 } = this;
		for(let i = 0; i < this.n; i++){
			const i3 = i * 3, i12 = i * 12;
			d[i12] -= dt;
			if(d[i12] <= 0){
				const l = --this.n;
				if(i !== l){
					const l3 = l * 3, l12 = l * 12;
					pos[i3] = pos[l3]; pos[i3 + 1] = pos[l3 + 1]; pos[i3 + 2] = pos[l3 + 2];
					vel[i3] = vel[l3]; vel[i3 + 1] = vel[l3 + 1]; vel[i3 + 2] = vel[l3 + 2];
					c0[i3] = c0[l3]; c0[i3 + 1] = c0[l3 + 1]; c0[i3 + 2] = c0[l3 + 2];
					for(let k = 0; k < 12; k++) d[i12 + k] = d[l12 + k];
				}
				i--; continue;
			}
			const k = 1 - d[i12] / d[i12 + 1];
			const drag = Math.max(0, 1 - d[i12 + 7] * dt);
			const turb = d[i12 + 9];
			if(turb){
				const s = d[i12 + 11] + t * 3.1;
				vel[i3] += Math.sin(s * 1.7 + pos[i3 + 1] * 2.0) * turb * dt;
				vel[i3 + 2] += Math.cos(s * 1.3 + pos[i3 + 1] * 2.3) * turb * dt;
			}
			vel[i3] *= drag; vel[i3 + 2] *= drag; vel[i3 + 1] = vel[i3 + 1] * drag - d[i12 + 8] * dt;
			pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
			if(pos[i3 + 1] < 0.02 && d[i12 + 8] > 0){ pos[i3 + 1] = 0.02; vel[i3 + 1] *= -0.35; }
			const i4 = i * 4;
			col[i4] = c0[i3] + (d[i12 + 4] - c0[i3]) * k; col[i4 + 1] = c0[i3 + 1] + (d[i12 + 5] - c0[i3 + 1]) * k; col[i4 + 2] = c0[i3 + 2] + (d[i12 + 6] - c0[i3 + 2]) * k;
			col[i4 + 3] = d[i12 + 10] * (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88);
			size[i] = d[i12 + 2] + (d[i12 + 3] - d[i12 + 2]) * k;
		}
		this.geo.setDrawRange(0, this.n);
		this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aColor.needsUpdate = true; this.geo.attributes.aSize.needsUpdate = true;
	}
}

/* ------------------------------------------------------------------ the FX hub */
const C = (h) => new THREE.Color(h);
export const PAL = {
	white: C('#ffffff'), hot: C('#ffdf9a'), yellow: C('#ffb838'), orange: C('#ff7412'), red: C('#cc2204'), dark: C('#3a0800'),
	smoke: C('#2a211e'), smoke2: C('#120e0d'), ice: C('#bfeaff'), ice2: C('#5aa8ff'), raw: C('#9fe6ff'), raw2: C('#6f5cff'),
	gold: C('#ffe08a'), black: C('#050208'), violet: C('#8a5cff')
};

export class FX {
	constructor(scene){
		this.scene = scene;
		this.add = new Particles(9000, true);
		this.smoke = new Particles(2500, false);
		scene.add(this.smoke.points, this.add.points);
		this.rings = []; this.tele = []; this.lights = []; this.nums = []; this.trails = [];
		this.ringGeo = new THREE.RingGeometry(0.86, 1, 64); this.ringGeo.rotateX(-Math.PI / 2);
		this.discGeo = new THREE.CircleGeometry(1, 48); this.discGeo.rotateX(-Math.PI / 2);
		this.boxGeo = new THREE.PlaneGeometry(1, 1); this.boxGeo.rotateX(-Math.PI / 2);
		for(let i = 0; i < 6; i++){ const L = new THREE.PointLight(0xffffff, 0, 18, 1.8); L.visible = false; scene.add(L); this.lights.push({ L, t: 0, life: 0, peak: 0 }); }
		this.dmgLayer = document.getElementById('dmgLayer');
	}
	setPixelScale(h, fov){ const s = h * 0.5 / Math.tan(fov * Math.PI / 360); this.add.mat.uniforms.uScale.value = s; this.smoke.mat.uniforms.uScale.value = s; }

	/* one glowing mote */
	glow(x, y, z, o){ o.x = x; o.y = y; o.z = z; this.add.emit(o); }
	puff(x, y, z, o){ o.x = x; o.y = y; o.z = z; this.smoke.emit(o); }

	/* living fire: white-hot core → yellow → orange → red, rising and turbulent, ending in smoke */
	fire(x, y, z, n, s, o){
		s = s || 1; o = o || {};
		const spread = o.spread == null ? 0.25 * s : o.spread, up = o.up == null ? 2.2 : o.up;
		for(let i = 0; i < n; i++){
			const hot = Math.random();
			this.add.emit({
				x: x + rand(-spread, spread), y: y + rand(0, spread), z: z + rand(-spread, spread),
				vx: (o.vx || 0) + rand(-0.6, 0.6) * s, vy: (o.vy || 0) + rand(0.5, 1) * up * s, vz: (o.vz || 0) + rand(-0.6, 0.6) * s,
				life: rand(0.35, 0.8) * (o.life || 1), size: rand(0.5, 0.95) * s, size2: 0.1 * s,
				color: hot > 0.75 ? PAL.hot : PAL.yellow, color2: hot > 0.5 ? PAL.orange : PAL.red, alpha: o.alpha || 0.4,
				drag: 1.2, grav: -1.5, turb: 5 * s
			});
		}
		if(o.smoke !== false && Math.random() < 0.35 * n) this.smoke.emit({ x, y: y + 0.5 * s, z, vx: rand(-0.3, 0.3), vy: rand(1.2, 2.2), vz: rand(-0.3, 0.3), life: rand(1, 1.8), size: 0.6 * s, size2: 2.2 * s, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.35, drag: 0.6, grav: -0.3, turb: 2 });
	}
	embers(x, y, z, n, speed, color){
		for(let i = 0; i < n; i++){
			const a = rand(0, TAU), e = rand(-0.2, 1), sp = rand(0.4, 1) * (speed || 6);
			this.add.emit({ x, y, z, vx: Math.cos(a) * sp * (1 - Math.abs(e) * 0.5), vy: e * sp, vz: Math.sin(a) * sp * (1 - Math.abs(e) * 0.5), life: rand(0.4, 1.1), size: rand(0.1, 0.24), size2: 0.02, color: color || PAL.yellow, color2: PAL.red, drag: 1.2, grav: 9 });
		}
	}
	/* a burst of coloured sparks + a flash (a spell or weapon impact) */
	burst(x, y, z, color, n, speed, size){
		const c = color instanceof THREE.Color ? color : C(color);
		for(let i = 0; i < (n || 14); i++){
			const a = rand(0, TAU), e = rand(-0.6, 0.9), sp = rand(0.3, 1) * (speed || 7);
			this.add.emit({ x, y, z, vx: Math.cos(a) * sp, vy: e * sp, vz: Math.sin(a) * sp, life: rand(0.25, 0.6), size: rand(0.16, 0.34) * (size || 1), size2: 0.02, color: c, color2: c, alpha: 0.8, drag: 3, grav: 4 });
		}
		this.add.emit({ x, y, z, life: 0.16, size: 2.2 * (size || 1), size2: 3.4 * (size || 1), color: c, alpha: 0.4, drag: 0 });
	}
	explosion(x, y, z, s){
		s = s || 1;
		this.fire(x, y, z, Math.round(26 * s), 1.6 * s, { spread: 0.8 * s, up: 3.2 });
		this.embers(x, y + 0.3, z, Math.round(30 * s), 11 * s);
		for(let i = 0; i < 8 * s; i++) this.smoke.emit({ x: x + rand(-1, 1) * s, y: y + rand(0.2, 1.2), z: z + rand(-1, 1) * s, vx: rand(-1.5, 1.5), vy: rand(1, 3), vz: rand(-1.5, 1.5), life: rand(1.2, 2.2), size: 1.2 * s, size2: 3.6 * s, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.5, drag: 0.8, grav: -0.2, turb: 2 });
		this.add.emit({ x, y: y + 0.5, z, life: 0.22, size: 6 * s, size2: 9 * s, color: PAL.yellow, color2: PAL.orange, alpha: 0.5, drag: 0 });
		this.ring(x, z, 0.5, 5.5 * s, 0.45, '#ffb04a');
		this.flash(x, y + 1, z, '#ff9a3a', 60 * s, 0.35);
		this.shake(0.35 * s);
	}

	/* an expanding ring on the ground */
	ring(x, z, r0, r1, life, color, y){
		const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(1.15), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
		m.position.set(x, y == null ? 0.07 : y, z); m.renderOrder = 15;
		this.scene.add(m); this.rings.push({ m, r0, r1, t: 0, life });
	}
	flash(x, y, z, color, intensity, life){
		let best = this.lights[0];
		for(const l of this.lights){ if(l.t >= l.life){ best = l; break; } if(l.life - l.t < best.life - best.t) best = l; }
		best.L.position.set(x, y, z); best.L.color.set(color); best.peak = intensity; best.t = 0; best.life = life; best.L.visible = true;
	}
	shake(a){ G.shake = Math.min(1.6, Math.max(G.shake, a)); }

	/* ground warnings before an attack lands. kind: 'circle' {x,z,r} · 'line' {x,z,len,w,ang} · 'cone' {x,z,r,ang,arc} */
	telegraph(kind, o, dur, color){
		const col = C(color || '#ff5a1e');
		let outline, fill, group = new THREE.Group();
		const mk = (geo, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.1), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
		if(kind === 'circle'){
			outline = mk(this.ringGeo, 0.75); outline.scale.setScalar(o.r);
			fill = mk(this.discGeo, 0.12); fill.scale.setScalar(0.01);
		} else if(kind === 'line'){
			outline = mk(this.boxGeo, 0.08); outline.scale.set(o.w, 1, o.len); outline.position.z = o.len / 2;
			fill = mk(this.boxGeo, 0.16); fill.scale.set(o.w, 1, 0.01); fill.position.z = 0;
			group.rotation.y = o.ang;
		} else {
			const g = new THREE.CircleGeometry(1, 32, -o.arc / 2, o.arc); g.rotateX(-Math.PI / 2);
			outline = mk(g, 0.08); outline.scale.setScalar(o.r);
			fill = mk(g, 0.16); fill.scale.setScalar(0.01);
			group.rotation.y = -o.ang;
		}
		group.add(outline, fill); group.position.set(o.x, 0.06, o.z); group.renderOrder = 14;
		this.scene.add(group);
		const t = { group, fill, kind, o, t: 0, dur, follow: o.follow || null };
		this.tele.push(t);
		return t;
	}

	/* floating numbers */
	number(pos, text, color, crit){
		if(this.nums.length > 60) return;
		const el = document.createElement('div');
		el.className = 'dmg' + (crit ? ' crit' : ''); el.textContent = text; el.style.color = color || '#fff';
		this.dmgLayer.appendChild(el);
		this.nums.push({ el, p: pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 0, rand(-0.3, 0.3))), t: 0, vy: 2.4 });
	}

	trail(color, len, life){ const tr = new Trail(this.scene, color, len, life); this.trails.push(tr); return tr; }
	/* let a trail fade out, then remove it */
	dropTrail(tr){ tr.dying = true; }

	update(dt, t){
		this.add.update(dt, t); this.smoke.update(dt, t);
		for(let i = this.rings.length - 1; i >= 0; i--){
			const r = this.rings[i]; r.t += dt; const k = r.t / r.life;
			if(k >= 1){ this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); continue; }
			const e = 1 - (1 - k) * (1 - k);
			r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * e); r.m.material.opacity = 1 - k;
		}
		for(let i = this.tele.length - 1; i >= 0; i--){
			const q = this.tele[i]; q.t += dt; const k = clamp(q.t / q.dur, 0, 1);
			if(q.follow){ q.group.position.x = q.follow.x; q.group.position.z = q.follow.z; }
			if(q.kind === 'line'){ q.fill.scale.z = Math.max(0.01, q.o.len * k); q.fill.position.z = q.o.len * k / 2; }
			else q.fill.scale.setScalar(Math.max(0.01, q.o.r * k));
			q.fill.material.opacity = 0.1 + 0.12 * k + (k > 0.8 ? 0.1 * (0.5 + 0.5 * Math.sin(t * 40)) : 0);
			if(q.t >= q.dur + 0.05 || q.dead){ this.scene.remove(q.group); q.group.traverse(m => { if(m.material) m.material.dispose(); }); this.tele.splice(i, 1); }
		}
		for(const l of this.lights){
			if(l.t >= l.life){ l.L.visible = false; continue; }
			l.t += dt; l.L.intensity = l.peak * Math.max(0, 1 - l.t / l.life);
		}
		const cam = G.camera, w = innerWidth, h = innerHeight, v = _v;
		for(let i = this.nums.length - 1; i >= 0; i--){
			const n = this.nums[i]; n.t += dt; n.p.y += n.vy * dt; n.vy *= 0.94;
			if(n.t > 0.9){ n.el.remove(); this.nums.splice(i, 1); continue; }
			v.copy(n.p).project(cam);
			if(v.z > 1){ n.el.style.opacity = 0; continue; }
			n.el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px'; n.el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
			n.el.style.opacity = n.t > 0.55 ? String(1 - (n.t - 0.55) / 0.35) : '1';
		}
		for(let i = this.trails.length - 1; i >= 0; i--){ const tr = this.trails[i]; tr.update(dt); if(tr.dying && !tr.pts.length){ this.scene.remove(tr.mesh); tr.geo.dispose(); tr.mat.dispose(); this.trails.splice(i, 1); } }
	}
}
const _v = new THREE.Vector3();

/* ------------------------------------------------------------------ a weapon / wing trail ribbon */
class Trail {
	constructor(scene, color, len, life){
		this.len = len || 14; this.n = 0; this.on = false; this.life = life || 0.22;
		this.pts = [];          // [{a:Vector3, b:Vector3, t}]
		const g = new THREE.BufferGeometry();
		this.posArr = new Float32Array(this.len * 2 * 3); this.alphaArr = new Float32Array(this.len * 2);
		g.setAttribute('position', new THREE.BufferAttribute(this.posArr, 3).setUsage(THREE.DynamicDrawUsage));
		g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphaArr, 1).setUsage(THREE.DynamicDrawUsage));
		const idx = [];
		for(let i = 0; i < this.len - 1; i++){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
		g.setIndex(idx);
		this.mat = new THREE.ShaderMaterial({
			uniforms: { uColor: { value: new THREE.Color(color || '#ffffff') } },
			vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
			fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor * vA * 1.1, 1.0); }',
			transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
		});
		this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18;
		scene.add(this.mesh); this.geo = g;
	}
	setColor(c){ this.mat.uniforms.uColor.value.set(c); }
	push(a, b){ this.pts.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if(this.pts.length > this.len) this.pts.pop(); }
	update(dt){
		for(const p of this.pts) p.t += dt;
		while(this.pts.length && this.pts[this.pts.length - 1].t > this.life) this.pts.pop();
		const n = this.pts.length;
		for(let i = 0; i < this.len; i++){
			const p = this.pts[Math.min(i, n - 1)], o = i * 6;
			if(!p){ this.alphaArr[i * 2] = this.alphaArr[i * 2 + 1] = 0; continue; }
			this.posArr[o] = p.a.x; this.posArr[o + 1] = p.a.y; this.posArr[o + 2] = p.a.z;
			this.posArr[o + 3] = p.b.x; this.posArr[o + 4] = p.b.y; this.posArr[o + 5] = p.b.z;
			const k = i >= n ? 0 : Math.max(0, 1 - p.t / this.life);
			this.alphaArr[i * 2] = k * 0.15; this.alphaArr[i * 2 + 1] = k;
		}
		this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aAlpha.needsUpdate = true;
		this.mesh.visible = n > 1;
	}
}
