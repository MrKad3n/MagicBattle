// The fire sandbox arena: a basalt platform ringed by lava inside a volcanic cavern.
import * as THREE from 'three';
import { G, ARENA_R, tex, rand, TAU } from './core.js';
import { PAL } from './fx.js';

let lavaMat = null;

/* make the orange veins of a painted texture glow (and bloom) */
function glowVeins(mat, strength){
	mat.onBeforeCompile = (sh) => {
		sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
			`#include <emissivemap_fragment>
			float vein = smoothstep(0.22, 0.6, diffuseColor.r - diffuseColor.b * 1.25) * smoothstep(0.35, 0.8, diffuseColor.r);
			totalEmissiveRadiance += diffuseColor.rgb * vein * ${strength.toFixed(2)};`);
	};
	return mat;
}
export { glowVeins };

export function buildWorld(scene){
	scene.background = new THREE.Color(0x120504);
	scene.fog = new THREE.FogExp2(0x1c0806, 0.0075);

	// cavern backdrop
	const skyT = tex('sky.jpg'); skyT.wrapS = THREE.MirroredRepeatWrapping; skyT.repeat.set(3, 1);
	const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 24), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, color: 0x6e5e5a }));
	sky.position.y = -30; scene.add(sky);

	// lights
	scene.add(new THREE.HemisphereLight(0xffd0b0, 0x7a2a10, 1.15));
	const bounce = new THREE.DirectionalLight(0xff7a3a, 0.7); bounce.position.set(-20, 6, -24); scene.add(bounce);
	const sun = new THREE.DirectionalLight(0xffe2c4, 1.5);
	sun.position.set(26, 44, 18); sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	const sc = sun.shadow.camera; sc.left = -52; sc.right = 52; sc.top = 52; sc.bottom = -52; sc.near = 1; sc.far = 140;
	sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
	scene.add(sun);
	for(let i = 0; i < 4; i++){
		const a = i / 4 * TAU + 0.4, L = new THREE.PointLight(0xff5a14, 260, 70, 1.6);
		L.position.set(Math.cos(a) * (ARENA_R + 6), 2.5, Math.sin(a) * (ARENA_R + 6)); scene.add(L);
	}

	// the platform
	const floorMat = glowVeins(new THREE.MeshStandardMaterial({ map: tex('floor.jpg', 11), roughness: 0.92, metalness: 0.05 }), 2.6);
	const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.2, 96), floorMat);
	floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
	const wallT = tex('wall.jpg');
	const rimT = wallT.clone(); rimT.needsUpdate = true; rimT.repeat.set(40, 1);
	const rim = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 2.2, ARENA_R + 3.4, 5, 96, 1, true), glowVeins(new THREE.MeshStandardMaterial({ map: rimT, roughness: 0.9 }), 1.6));
	rim.position.y = -2.5; scene.add(rim);
	const lip = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 1.5, 0.55, 8, 96), new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.8 }));
	lip.rotation.x = Math.PI / 2; lip.position.y = 0.05; lip.receiveShadow = true; scene.add(lip);

	// lava sea
	const lavaT = tex('lava.jpg');
	lavaMat = new THREE.ShaderMaterial({
		uniforms: { uMap: { value: lavaT }, uTime: { value: 0 }, fogColor: { value: scene.fog.color }, fogDensity: { value: scene.fog.density } },
		vertexShader: 'varying vec2 vUv; varying float vDepth; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
		fragmentShader: `
			uniform sampler2D uMap; uniform float uTime; uniform vec3 fogColor; uniform float fogDensity; varying vec2 vUv; varying float vDepth;
			void main(){
				vec2 u = vUv * 26.0;
				vec2 w = vec2(sin(u.y * 1.3 + uTime * 0.35), cos(u.x * 1.1 - uTime * 0.3)) * 0.06;
				vec3 a = texture2D(uMap, u + w + vec2(uTime * 0.012, uTime * 0.008)).rgb;
				vec3 b = texture2D(uMap, u * 0.57 - w + vec2(-uTime * 0.009, uTime * 0.011)).rgb;
				vec3 c = mix(a, b, 0.5);
				float heat = smoothstep(0.25, 0.95, c.r * 0.7 + c.g * 0.6);
				vec3 col = c * (0.55 + heat * 3.2) + vec3(1.0, 0.35, 0.05) * heat * heat * 1.4;
				float f = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth * 0.6);
				gl_FragColor = vec4(mix(col, fogColor * 2.0, f), 1.0);
			}`
	});
	const lava = new THREE.Mesh(new THREE.CircleGeometry(250, 64), lavaMat);
	lava.rotation.x = -Math.PI / 2; lava.position.y = -3.2; scene.add(lava);

	// pillars (they block movement, enemy shots and spells)
	const pilMat = glowVeins(new THREE.MeshStandardMaterial({ map: (() => { const t = wallT.clone(); t.needsUpdate = true; t.repeat.set(2, 3); return t; })(), roughness: 0.85 }), 2.0);
	const capMat = new THREE.MeshStandardMaterial({ color: 0x241a16, roughness: 0.8 });
	for(let i = 0; i < 6; i++){
		const a = i / 6 * TAU + 0.3, x = Math.cos(a) * 27, z = Math.sin(a) * 27, h = i % 3 === 1 ? 5.5 : 11, r = 1.7;
		const g = new THREE.Group();
		const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 10), pilMat); shaft.position.y = h / 2; shaft.castShadow = shaft.receiveShadow = true;
		const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.4, 0.8, 10), capMat); base.position.y = 0.4; base.castShadow = true;
		const cap = new THREE.Mesh(i % 3 === 1 ? new THREE.ConeGeometry(r * 1.05, 1.4, 7) : new THREE.CylinderGeometry(r * 1.35, r * 1.0, 0.9, 10), capMat); cap.position.y = h + 0.4; cap.castShadow = true;
		if(i % 3 === 1) cap.rotation.z = 0.25;
		g.add(shaft, base, cap); g.position.set(x, 0, z); scene.add(g);
		G.pillars.push({ x, z, r: r + 0.15, h, group: g, broken: false });
	}

	// distant spires for depth
	const spMat = new THREE.MeshStandardMaterial({ color: 0x140c0a, roughness: 1 });
	for(let i = 0; i < 38; i++){
		const a = rand(0, TAU), d = rand(70, 170), h = rand(14, 60);
		const s = new THREE.Mesh(new THREE.ConeGeometry(rand(4, 12), h, 6), spMat);
		s.position.set(Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d); s.rotation.set(rand(-0.12, 0.12), rand(0, 3), rand(-0.12, 0.12)); scene.add(s);
	}
	// brazier bowls on the rim
	for(let i = 0; i < 8; i++){
		const a = i / 8 * TAU, x = Math.cos(a) * (ARENA_R - 1.2), z = Math.sin(a) * (ARENA_R - 1.2);
		const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.5, 0.9, 10), capMat); bowl.position.set(x, 1.6, z); bowl.castShadow = true;
		const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.3, 8), capMat); post.position.set(x, 0.65, z);
		scene.add(bowl, post); braziers.push({ x, z });
	}
}
const braziers = [];

export function updateWorld(dt, t){
	if(lavaMat) lavaMat.uniforms.uTime.value = t;
	const fx = G.fx;
	for(const b of braziers) if(Math.random() < 0.55) fx.fire(b.x, 2.1, b.z, 1, 0.9, { smoke: false });
	// drifting embers off the lava
	for(let i = 0; i < 2; i++){
		const a = rand(0, TAU), d = rand(ARENA_R + 2, ARENA_R + 40);
		fx.glow(Math.cos(a) * d, -2.5, Math.sin(a) * d, { vx: rand(-1, 1), vy: rand(2, 6), vz: rand(-1, 1), life: rand(2, 5), size: rand(0.18, 0.4), size2: 0.02, color: PAL.yellow, color2: PAL.red, drag: 0.1, grav: -0.4, turb: 3 });
	}
}
