// Models + rigging.
// The character meshes in 3d/assets/models/*.glb were generated with Higgsfield (concept image → 3D mesh).
// They arrive as plain textured meshes with no skeleton, so this module gives each one bones: every rig below
// lists joints (in the model's own -0.5…0.5 units) and a rule that says which joints each vertex follows.
// A missing model simply leaves the game on its code-built stand-in.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from './core.js';

const NAMES = ['wizard', 'imp', 'serpent', 'mage', 'golem', 'dragon'];
const cache = {};
export async function loadModels(onProgress){
	const loader = new GLTFLoader();
	let done = 0;
	await Promise.all(NAMES.map(n => new Promise((res) => {
		loader.load(asset('models/' + n + '.glb'), (g) => {
			let mesh = null; g.scene.traverse(o => { if(o.isMesh && !mesh) mesh = o; });
			if(mesh) cache[n] = { geometry: mesh.geometry, map: mesh.material.map || null };
			if(onProgress) onProgress(++done, NAMES.length); res();
		}, undefined, () => { console.warn('[3D] model missing:', n); if(onProgress) onProgress(++done, NAMES.length); res(); });
	})));
}
export const hasModel = (n) => !!cache[n];

/* Any other model file, fetched the first time it is asked for. Resolves to { geometry, map } or null if there is no such file. */
const statics = {};
export function loadStatic(file){
	if(statics[file]) return statics[file];
	return statics[file] = fetch(asset('models/' + file + '.glb'), { method: 'HEAD' }).then(r => {
		if(!r.ok) return null;
		return new Promise((res) => new GLTFLoader().load(asset('models/' + file + '.glb'), (g) => {
			let mesh = null; g.scene.traverse(o => { if(o.isMesh && !mesh) mesh = o; });
			if(!mesh){ res(null); return; }
			mesh.geometry.computeVertexNormals();
			res({ geometry: mesh.geometry, map: mesh.material.map || null });
		}, undefined, () => res(null)));
	}).catch(() => null);
}

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ the rigs
   joints: [name, parent, x, y, z]   weights(x, y, z, ax) → { joint: weight, … } (normalised later; up to 4 kept) */
const humanoid = (m) => ({
	joints: [
		['hips', null, 0, m.hipY, 0], ['spine', 'hips', 0, m.spineY, 0], ['head', 'spine', 0, m.neckY, 0],
		['armR', 'spine', -m.shX, m.shY, m.armZ || 0], ['foreR', 'armR', -m.elX, m.elY, m.armZ || 0],
		['armL', 'spine', m.shX, m.shY, m.armZ || 0], ['foreL', 'armL', m.elX, m.elY, m.armZ || 0],
		// a wrist and a knuckle joint, so a hand can turn and close around a grip
		...(m.hand ? [['handR', 'foreR', -m.hand.wr, m.hand.y, m.hand.z], ['fingR', 'handR', -m.hand.kn, m.hand.y, m.hand.z], ['handL', 'foreL', m.hand.wr, m.hand.y, m.hand.z], ['fingL', 'handL', m.hand.kn, m.hand.y, m.hand.z]] : []),
		...(m.legs ? [['legR', 'hips', -m.legX, m.hipY - 0.02, 0], ['shinR', 'legR', -m.legX, m.kneeY, 0], ['legL', 'hips', m.legX, m.hipY - 0.02, 0], ['shinL', 'legL', m.legX, m.kneeY, 0]] : [])
	],
	weights(x, y, z, ax){
		const S = x < 0 ? 'R' : 'L', w = {};
		let arm = m.isArm(ax, y) ? ss(m.armIn, m.armIn + 0.05, ax) : 0;
		const fore = m.isFore(ax, y);
		if(arm > 0){
			const hd = m.hand ? ss(m.hand.wr - 0.012, m.hand.wr + 0.008, ax) : 0, fg = m.hand ? ss(m.hand.kn - 0.01, m.hand.kn + 0.01, ax) : 0;
			w['arm' + S] = arm * (1 - fore); w['fore' + S] = arm * fore * (1 - hd);
			if(hd > 0){ w['hand' + S] = arm * fore * hd * (1 - fg); w['fing' + S] = arm * fore * hd * fg; }
		}
		let rest = 1 - arm;
		if(rest <= 0) return w;
		const head = Math.abs(x) < m.headW ? ss(m.neckY - 0.01, m.neckY + 0.03, y) : 0;
		if(head > 0){ w.head = rest * head; rest *= 1 - head; }
		if(m.legs){
			// only what is close to a leg follows it fully; a coat or skirt hanging around the legs follows a little
			const near = m.legR ? ss(m.legR * 1.6, m.legR, Math.hypot(ax - m.legX, z)) : 1;
			const leg = ss(m.hipY + 0.01, m.hipY - 0.08, y) * ((m.cloth == null ? 1 : m.cloth) + (1 - (m.cloth == null ? 1 : m.cloth)) * near);
			if(leg > 0){
				const L = ss(-0.03, 0.03, x), shin = ss(m.kneeY + 0.03, m.kneeY - 0.03, y);
				w.legL = (w.legL || 0) + rest * leg * L * (1 - shin); w.shinL = rest * leg * L * shin;
				w.legR = (w.legR || 0) + rest * leg * (1 - L) * (1 - shin); w.shinR = rest * leg * (1 - L) * shin;
				rest *= 1 - leg;
			}
		}
		const sp = ss(m.hipY, m.spineY + 0.04, y);
		w.spine = (w.spine || 0) + rest * sp; w.hips = rest * (1 - sp);
		return w;
	}
});
function chain(prefix, pts, parent){ return pts.map((p, i) => [prefix + i, i === 0 ? parent : prefix + (i - 1), p[0], p[1], p[2]]); }

const RIGS = {
	wizard: Object.assign(humanoid({
		hipY: -0.04, spineY: 0.03, neckY: 0.2, headW: 0.3, shX: 0.085, shY: 0.165, elX: 0.27, elY: 0.165, armZ: 0.02, legs: true, legX: 0.045, kneeY: -0.29, armIn: 0.085,
		legR: 0.06, cloth: 0.3, hand: { wr: 0.415, kn: 0.455, y: 0.165, z: 0.03 },
		isArm: (ax, y) => (ax > 0.085 && y > 0.06 && y < 0.25) || ax > 0.22, isFore: (ax) => ss(0.24, 0.30, ax)
	}), { height: 1.85 }),
	mage: Object.assign(humanoid({
		hipY: -0.05, spineY: 0.1, neckY: 0.3, headW: 0.11, shX: 0.09, shY: 0.27, elX: 0.27, elY: 0.25, legs: false, armIn: 0.09,
		isArm: (ax, y) => (ax > 0.09 && y > 0.0) || ax > 0.2, isFore: (ax) => ss(0.24, 0.30, ax)
	}), { height: 1.9 }),
	golem: Object.assign(humanoid({
		hipY: -0.08, spineY: 0.1, neckY: 0.34, headW: 0.09, shX: 0.27, shY: 0.27, elX: 0.4, elY: 0.05, legs: true, legX: 0.15, kneeY: -0.28, armIn: 0.25,
		isArm: (ax, y) => ax > 0.27 && y > -0.24, isFore: (ax, y) => ss(0.1, 0.0, y)
	}), { height: 3.3 }),
	imp: {
		height: 1.25,
		joints: [['body', null, 0, -0.1, 0], ['head', 'body', 0, 0.07, 0], ['wingR', 'body', -0.07, 0.1, -0.05], ['wingL', 'body', 0.07, 0.1, -0.05], ['tail', 'body', 0, -0.25, -0.05]],
		weights(x, y, z, ax){
			const w = {}, S = x < 0 ? 'R' : 'L';
			const wing = z < -0.015 && y > -0.2 ? ss(0.06, 0.14, ax) * ss(-0.015, -0.04, z) : 0;
			if(wing > 0) w['wing' + S] = wing;
			let rest = 1 - wing;
			const tail = z < -0.05 && y < -0.12 ? ss(-0.05, -0.09, z) : 0;
			if(tail > 0){ w.tail = rest * tail; rest *= 1 - tail; }
			const head = ss(0.05, 0.1, y);
			w.head = rest * head; w.body = rest * (1 - head);
			return w;
		}
	},
	serpent: (() => {
		const n = 10, pts = []; for(let i = 0; i < n; i++) pts.push([0, 0, 0.42 - i * 0.095]);
		return {
			length: 5.6, segs: n,
			joints: chain('s', pts, null),
			weights(x, y, z){
				const f = Math.min(n - 1, Math.max(0, (0.42 - z) / 0.095)), i = Math.floor(f), t = f - i, w = {};
				w['s' + i] = 1 - t; if(i + 1 < n) w['s' + (i + 1)] = t; else w['s' + i] = 1;
				return w;
			}
		};
	})(),
	dragon: (() => {
		const tail = [[0, -0.1, 0.1], [0.02, -0.12, -0.05], [0.08, -0.14, -0.2], [0.16, -0.15, -0.33], [0.24, -0.15, -0.45]];
		return {
			height: 6.6,
			joints: [['body', null, 0, -0.1, 0.25], ['neck', 'body', 0, 0.0, 0.32], ['head', 'neck', 0, 0.12, 0.38],
				['wingR', 'body', -0.07, 0.06, 0.24], ['wingR2', 'wingR', -0.28, 0.1, 0.24], ['wingL', 'body', 0.07, 0.06, 0.24], ['wingL2', 'wingL', 0.28, 0.1, 0.24],
				...chain('t', tail, 'body')],
			weights(x, y, z, ax){
				const w = {}, S = x < 0 ? 'R' : 'L';
				const wing = ss(0.08, 0.16, ax) * ss(-0.12, -0.04, y);
				if(wing > 0){ const o = ss(0.24, 0.32, ax); w['wing' + S + '2'] = wing * o; w['wing' + S] = wing * (1 - o); }
				let rest = 1 - wing;
				if(rest <= 0) return w;
				const tl = ss(0.14, 0.04, z);
				if(tl > 0){
					const f = Math.min(4, Math.max(0, (0.1 - z) / 0.14)), i = Math.floor(f), t = f - i;
					w['t' + i] = rest * tl * (1 - t); if(i < 4) w['t' + (i + 1)] = rest * tl * t; else w['t' + i] = rest * tl;
					rest *= 1 - tl;
				}
				const neck = ax < 0.1 ? ss(-0.03, 0.05, y) : 0;
				if(neck > 0){ const h = ss(0.1, 0.16, y); w.head = rest * neck * h; w.neck = rest * neck * (1 - h); rest *= 1 - neck; }
				w.body = (w.body || 0) + rest;
				return w;
			}
		};
	})()
};

/* Build a skinned, rigged copy of a model.
   Returns { group, mesh, bones: { name: Bone }, scale, toWorld(x, y, z) } with the model standing on y = 0, facing +Z. */
export function makeRigged(name, opts){
	const src = cache[name], rig = RIGS[name];
	if(!src || !rig) return null;
	opts = opts || {};
	const g = src.geometry.clone();
	g.computeVertexNormals();
	g.computeBoundingBox();
	const bb = g.boundingBox, sy = bb.max.y - bb.min.y;
	const scale = rig.length ? rig.length / (bb.max.z - bb.min.z) : (opts.height || rig.height) / sy;
	const oy = -bb.min.y;
	// bones (in world units, model standing on y = 0)
	const bones = {}, order = [], world = {};
	for(const [n, parent, x, y, z] of rig.joints){
		const b = new THREE.Bone(); b.name = n; bones[n] = b; order.push(b);
		world[n] = new THREE.Vector3(x * scale, (y + oy) * scale, z * scale);
		if(parent){ bones[parent].add(b); b.position.copy(world[n]).sub(world[parent]); } else b.position.copy(world[n]);
	}
	const index = {}; order.forEach((b, i) => { index[b.name] = i; });
	// skin weights
	const pos = g.attributes.position, n = pos.count;
	const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
	for(let i = 0; i < n; i++){
		const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
		const w = rig.weights(x, y, z, Math.abs(x));
		const list = Object.keys(w).filter(k => w[k] > 0.001 && index[k] != null).sort((a, b) => w[b] - w[a]).slice(0, 4);
		let tot = 0; for(const k of list) tot += w[k];
		if(!list.length || !(tot > 0)){ si[i * 4] = 0; sw[i * 4] = 1; continue; }
		list.forEach((k, j) => { si[i * 4 + j] = index[k]; sw[i * 4 + j] = w[k] / tot; });
	}
	// bake the scale into the geometry so bones and vertices share one space
	g.translate(0, oy, 0); g.scale(scale, scale, scale);
	g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
	g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
	const mat = new THREE.MeshStandardMaterial({ map: src.map, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide });
	if(opts.glow){ mat.emissiveMap = src.map; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = opts.glow; }
	else mat.emissive = new THREE.Color(0x000000);
	const mesh = new THREE.SkinnedMesh(g, mat);
	mesh.castShadow = true; mesh.frustumCulled = false;
	const group = new THREE.Group();
	const root = order[0]; group.add(root); group.add(mesh);
	group.updateMatrixWorld(true);
	mesh.bind(new THREE.Skeleton(order));
	return { group, mesh, mat, bones, scale, joint: world, toWorld: (x, y, z) => new THREE.Vector3(x * scale, (y + oy) * scale, z * scale), rest: Object.fromEntries(order.map(b => [b.name, b.position.clone()])) };
}
/* an empty frame under a bone at a point given in model units (hand, mouth, staff tip …) */
export function socket(r, boneName, x, y, z){
	const o = new THREE.Object3D(), b = r.bones[boneName];
	o.position.copy(r.toWorld(x, y, z)).sub(r.joint[boneName]);
	b.add(o); return o;
}
