// Magic Battle 3D — entry point: renderer + bloom, input, camera, and the game loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { G, ME, clamp, damp, rand, CHEST } from './core.js';
import { FX } from './fx.js';
import { buildWorld, updateWorld } from './world.js';
import { Player } from './player.js';
import { Magic } from './magic.js';
import { spawn, updateEnemies } from './enemies.js';
import './boss.js';
import { UI } from './ui.js';
import { loadModels } from './rig.js';

const boot = document.getElementById('boot'), bootMsg = document.getElementById('bootMsg');
function fail(msg){ bootMsg.textContent = msg; bootMsg.style.color = '#ff8a8a'; throw new Error(msg); }

/* ---- shared sign-in: online, the 3D game needs the same account as the 2D game (local play skips it) ---- */
(function gate(){
	const h = (location.hostname || '').toLowerCase();
	const local = location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.indexOf('localhost') !== -1;
	if(local) return;
	let ok = false;
	try { for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.indexOf('sb-') === 0 && k.indexOf('-auth-token') !== -1 && (localStorage.getItem(k) || '').indexOf('access_token') !== -1) ok = true; } } catch(e){}
	if(!ok){ try { sessionStorage.setItem('mb_needSignIn', '1'); } catch(e){} location.replace('index.html'); }      // (base is 2d/: the 2D menu holds the sign-in)
})();

if(!ME) fail('The magic engine failed to load.');
if(!window.MELEE_WEAPONS) fail('The weapon sets failed to load.');

/* ---- renderer ---- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.domElement.id = 'view';
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 600);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());
G.scene = scene; G.camera = camera; G.renderer = renderer;
{	// a small light probe so metal has something to reflect: warm lava glow from below, pale light from above
	const es = new THREE.Scene(); es.background = new THREE.Color(0x241512);
	const mk = (c, k, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); es.add(m); };
	mk(0xffe6c8, 5, 6, 8, 4, 3.5); mk(0xff7a2a, 3, -7, -5, -3, 5); mk(0x9fc8ff, 3, -4, 7, -6, 2.5); mk(0xff9a40, 3, 5, -6, 6, 4);
	const pm = new THREE.PMREMGenerator(renderer); G.envMap = pm.fromScene(es, 0.04).texture; pm.dispose();
}

/* ---- models (Higgsfield meshes; the game falls back to code-built stand-ins if one is missing) ---- */
await loadModels((n, of) => { bootMsg.textContent = 'Loading models… ' + n + ' / ' + of; });

/* ---- world ---- */
G.fx = new FX(scene);
buildWorld(scene);
G.ui = new UI();
G.input = { keys: new Set(), pressed: new Set(), attackHeld: false, castHeld: false, mx: 0, my: 0 };
G.player = new Player(scene);
G.magic = new Magic(scene);
G.ui.renderHotbar();
G.ui.select(G.magic.slots.findIndex(s => s && ME.isMagicSpell(s)) >= 0 ? G.magic.slots.findIndex(s => s && ME.isMagicSpell(s)) : 0);
{ const w = G.magic.slots.find(s => s && ME.isWeaponSlot(s)); if(w) G.player.setWeapon(w.weaponId); }
spawn('dummy', 0, 4, { hpMode: 1e9 });

/* ---- input ---- */
const inp = G.input;
const typing = () => { const a = document.activeElement; return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)); };
const blocked = () => (window.MagicForge && window.MagicForge.isOpen()) || typing();
addEventListener('keydown', (e) => {
	if(blocked()) return;
	if(e.code === 'Tab'){ e.preventDefault(); G.ui.toggle('spawn'); return; }
	if(e.repeat) return;
	inp.keys.add(e.code); inp.pressed.add(e.code);
	const P = G.player, m = /^Digit(\d)$/.exec(e.code);
	if(m){ G.ui.select(m[1] === '0' ? 9 : +m[1] - 1); return; }
	if(e.code.indexOf('Arrow') === 0){ e.preventDefault(); return; }      // the camera reads them every frame
	// instant-cast keybinds from the 2D game's Settings (picks that slot and fires)
	if(!USED.has(e.code)){
		const bs = bindSlot(e.key);
		if(bs >= 0){
			G.ui.select(bs); e.preventDefault();
			const s = G.magic.slots[bs];
			if(s && ME.isMagicSpell(s)){ bindHeld = e.code; inp.castHeld = true; updateAim(); G.magic.cast(bs); }
			else if(s){ inp.attackHeld = true; P.requestAttack('light'); }
			return;
		}
	}
	switch(e.code){
		case 'Space': e.preventDefault(); break;
		case 'KeyJ': inp.attackHeld = true; P.requestAttack('light'); break;
		case 'KeyE': P.requestAttack('launch'); break;
		case 'KeyC': P.requestAttack('low'); break;
		case 'KeyR': P.requestAttack('special'); break;
		case 'KeyF': G.magic.openForge(G.ui.sel); break;
		case 'KeyH': G.ui.toggle('help'); break;
		case 'KeyO': G.magic.endAll(); break;
		case 'KeyT': G.magic.trigger(); break;
		case 'Escape': G.ui.closePanels(); break;
	}
});
addEventListener('keyup', (e) => { inp.keys.delete(e.code); if(e.code === 'KeyJ') inp.attackHeld = false; if(e.code === bindHeld){ bindHeld = ''; inp.castHeld = mouseL; inp.attackHeld = inp.keys.has('KeyJ'); } });
const USED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyJ', 'KeyE', 'KeyC', 'KeyR', 'KeyQ', 'KeyF', 'KeyH', 'KeyO', 'KeyT', 'Tab', 'Escape']);
let bindHeld = '', mouseL = false;
function bindSlot(key){
	let map = null; try { map = JSON.parse(localStorage.getItem('magicBattle_slotKeybinds') || '{}'); } catch(err){ map = {}; }
	const k = key === ' ' ? 'space' : String(key).toLowerCase();
	for(const i in map){ const b = String(map[i] || '').toLowerCase(); if(b && b === k) return +i; }
	return -1;
}
addEventListener('blur', () => { inp.keys.clear(); inp.attackHeld = inp.castHeld = false; orbit = false; });
let orbit = false, lx = 0, ly = 0;
const cv = renderer.domElement;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', (e) => {
	if(blocked()) return;
	if(e.button === 2 || e.button === 1){ orbit = true; lx = e.clientX; ly = e.clientY; e.preventDefault(); return; }
	if(e.button !== 0) return;
	const s = G.ui.selected();
	mouseL = true;
	if(s && ME.isMagicSpell(s)){ inp.castHeld = true; updateAim(); G.magic.cast(G.ui.sel); }
	else { inp.attackHeld = true; G.player.requestAttack('light'); }
});
addEventListener('mouseup', (e) => { if(e.button === 2 || e.button === 1) orbit = false; if(e.button === 0){ mouseL = false; inp.castHeld = !!bindHeld; inp.attackHeld = inp.keys.has('KeyJ'); } });
addEventListener('mousemove', (e) => {
	inp.mx = e.clientX; inp.my = e.clientY;
	if(orbit){ G.camYaw -= (e.clientX - lx) * 0.0052; G.camPitch = clamp(G.camPitch + (e.clientY - ly) * 0.004, 0.04, 1.35); lx = e.clientX; ly = e.clientY; }
});
cv.addEventListener('wheel', (e) => { G.camDist = clamp(G.camDist + e.deltaY * 0.012, 6, 34); }, { passive: true });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); G.fx.setPixelScale(innerHeight, camera.fov); });
G.fx.setPixelScale(innerHeight, camera.fov);

/* ---- aim: where the cursor points in the world — a foe, a spot at chest height over the ground, or a point up in the air ---- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), sph = new THREE.Sphere(), hit = new THREE.Vector3();
const AIR_REACH = 24, GROUND_REACH = 60;
function updateAim(){
	ndc.set(inp.mx / innerWidth * 2 - 1, -(inp.my / innerHeight) * 2 + 1);
	ray.setFromCamera(ndc, camera);
	let best = null, bd = Infinity;
	for(const e of G.enemies){
		if(e.dead || e.untargetable) continue;
		sph.center.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z); sph.radius = Math.max(e.radius, e.height * 0.5) * 1.15;
		if(ray.ray.intersectSphere(sph, hit)){ const d = hit.distanceTo(camera.position); if(d < bd){ bd = d; best = e; } }
	}
	G.aimEnemy = best;
	const P = G.player;
	let air = false;
	if(best){ G.aim.set(best.pos.x, 0, best.pos.z); G.aimY = best.pos.y + best.height * 0.5; air = G.aimY > CHEST + 0.8; }
	else {
		// the cursor on the floor is a spot ON the floor: the spell flies down to it and strikes the ground there
		const g = ray.ray.intersectPlane(ground, hit);
		if(g && Math.hypot(hit.x - P.pos.x, hit.z - P.pos.z) < GROUND_REACH){ G.aim.set(hit.x, 0, hit.z); G.aimY = 0; }
		else {
			// the cursor is on the sky (or far past the arena): aim up along the view ray, AIR_REACH away from you
			const o = ray.ray.origin, d = ray.ray.direction, ox = o.x - P.pos.x, oz = o.z - P.pos.z;
			const a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - AIR_REACH * AIR_REACH;
			let t = 30; if(a > 1e-6){ const q = b * b - 4 * a * c; if(q >= 0) t = (-b + Math.sqrt(q)) / (2 * a); }
			t = clamp(t, 2, 200);
			G.aim.set(o.x + d.x * t, 0, o.z + d.z * t); G.aimY = clamp(o.y + d.y * t, 0.4, 40); air = true;
		}
	}
	marker.position.set(G.aim.x, 0.08, G.aim.z);
	airMarker.visible = air; if(air){ airMarker.position.set(G.aim.x, G.aimY, G.aim.z); airMarker.quaternion.copy(camera.quaternion); }
}
const marker = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
marker.rotation.x = -Math.PI / 2; marker.renderOrder = 16; scene.add(marker);
const airMarker = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
airMarker.renderOrder = 40; airMarker.visible = false; scene.add(airMarker);

/* ---- camera ---- */
const camTarget = new THREE.Vector3(0, 1.4, 12), camPos = new THREE.Vector3();
let camDistNow = 15;
function updateCamera(dt){
	if(G.debugCam){ camera.position.copy(G.debugCam.pos); camera.lookAt(G.debugCam.target); return; }      // tests: look at one spot (a hand, a joint)
	const P = G.player, boss = G.ui.boss && !G.ui.boss.dead ? G.ui.boss : null;
	if(!blocked()){
		const K = inp.keys, turn = (K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0), tilt = (K.has('ArrowUp') ? 1 : 0) - (K.has('ArrowDown') ? 1 : 0);
		G.camYaw += turn * 2.1 * dt; G.camPitch = clamp(G.camPitch - tilt * 1.2 * dt, 0.04, 1.35);
	}
	let want = boss ? Math.max(G.camDist, 15) : G.camDist;
	_t.set(P.pos.x, P.pos.y * 0.6 + 1.4, P.pos.z);
	camTarget.x = damp(camTarget.x, _t.x, 10, dt); camTarget.y = damp(camTarget.y, _t.y, 6, dt); camTarget.z = damp(camTarget.z, _t.z, 10, dt);
	const cp = Math.cos(G.camPitch), sp = Math.sin(G.camPitch);
	// never let a pillar stand between the camera and the wizard: pull the camera in front of it
	let dist = want;
	{
		const dx = Math.sin(G.camYaw) * cp, dz = Math.cos(G.camYaw) * cp;
		for(const p of G.pillars){
			const px = p.x - camTarget.x, pz = p.z - camTarget.z, along = (px * dx + pz * dz) / (cp * cp || 1);
			if(along <= 0 || along > dist) continue;
			const off = Math.hypot(px - dx * along, pz - dz * along);
			if(off < p.r + 0.7 && camTarget.y + sp * along < p.h + 1) dist = Math.min(dist, Math.max(2.5, along - p.r - 0.8));
		}
	}
	camDistNow = damp(camDistNow, dist, dist < camDistNow ? 18 : 4, dt || 0.016);
	want = camDistNow;
	camPos.set(camTarget.x + Math.sin(G.camYaw) * cp * want, camTarget.y + sp * want, camTarget.z + Math.cos(G.camYaw) * cp * want);
	camera.position.copy(camPos);
	if(G.shake > 0.001){ const s = G.shake * 0.5; camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camera.position.z += rand(-s, s); G.shake *= Math.exp(-7 * dt); }
	camera.lookAt(camTarget);
}
const _t = new THREE.Vector3();

/* ---- loop ---- */
let last = performance.now();
/* one tick of the whole game (also used by tests through G3D.step, when the page is not being drawn) */
function step(raw){
	let dt = raw * G.timeScale;
	if(G.hitstop > 0){ G.hitstop -= raw; dt *= 0.04; }
	const paused = window.MagicForge && window.MagicForge.isOpen();
	if(!paused){
		G.dt = dt; G.time += dt; G.frame++;
		updateAim();
		G.player.update(dt);
		updateEnemies(dt);
		G.magic.update(dt);
		updateWorld(dt, G.time);
		G.fx.update(dt, G.time);
		G.ui.update(raw);
	}
	inp.pressed.clear();
	updateCamera(raw);
}
function frame(now){
	requestAnimationFrame(frame);
	const raw = Math.min(0.05, (now - last) / 1000); last = now;
	step(raw);
	composer.render();
}
G.step = (dt, n) => { for(let i = 0; i < (n || 1); i++) step(dt || 1 / 60); composer.render(); };
updateCamera(0.016);
document.getElementById('hud').classList.remove('hidden');
boot.classList.add('out'); setTimeout(() => { boot.style.display = 'none'; }, 600);
G.ui.toast('Tab: spawn enemies and the boss · F: Rune Forge · H: controls');
requestAnimationFrame(frame);
window.G3D = G;      // for debugging in the console
