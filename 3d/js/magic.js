// Rune magic in 3D.
// The simulation is the 2D game's own MagicEngine (shared file, nothing forked): it runs on the ground plane.
// This module is (1) the host that tells the engine about the 3D world, and (2) the renderer that turns its energy
// into 3D effects: volumetric energy bodies per technique, shaped energy, zones, portals, constructs, sparks, rings,
// plus the engine's own 2D drawing projected on the floor as cast light.
import * as THREE from 'three';
import { G, ME, PX, CHEST, ARENA_R, clamp, damp, rand, solidAt, tex, TAU } from './core.js';
import { PAL } from './fx.js';
import { glowVeins } from './world.js';

const RUNE_SPELL_K = 1.8;            // the 2D game's spell-vs-melee balance constant
const SLOT_KEY = 'magicBattle_3dSlots';

/* ------------------------------------------------------------------ slots (shared with the 2D save) */
function chain(name, steps){
	const s = ME.blankSpell(name);
	let parent = s.rootId, gy = 0, first = true;
	for(const st of steps){
		let n;
		if(first){ n = s.nodes[s.rootId]; n.type = st[0]; n.params = ME.paramDefaults(st[0]); first = false; }
		else { gy++; n = ME.makeNode(st[0], parent, 's', 0, gy, gy); s.nodes[n.id] = n; }
		Object.assign(n.params, st[1] || {});
		if(st[2]) n.link = Object.assign(n.link, st[2]);
		parent = n.id;
	}
	s.seq = gy + 1;
	return s;
}
function defaultSlots(){
	const T = (id, p) => ['technique', { technique: id, power: p }];
	const shot = (shape, cp) => [['compress', { power: cp || 5, shape }], ['redirect', { toward: 'mouse' }]];
	return [
		ME.makeWeaponSlot('sword', 'Apprentice Blade'),
		ME.starterSpell(),
		chain('Fire Bolt', [['generate', { amount: 30 }], T('thermal', 6), ...shot('sphere')]),
		chain('Frost Lance', [['generate', { amount: 30 }], T('thermal', -6), ...shot('lance', 6)]),
		chain('Kinetic Spike', [['generate', { amount: 30 }], T('kinetic', 6), ...shot('spike')]),
		chain('Light Lance', [['generate', { amount: 30 }], T('light', 7), ...shot('lance', 7)]),
		chain('Gravity Well', [['generate', { amount: 40 }], T('gravity', 6), ['redirect', { toward: 'mouse' }]]),
		chain('Anti-Magic Orb', [['generate', { amount: 30 }], T('antimagic', 6), ['redirect', { toward: 'mouse' }]]),
		chain('Stone Wall', [['generate', { amount: 60 }], ['redirect', { toward: 'mouse' }], ['technique', { technique: 'construction', power: 6 }, { mode: 'delay', delay: 0.5 }]]),
		chain('Portal', [['generate', { amount: 120 }], ['technique', { technique: 'spatial', power: 6, spatial_dest: 'mouse' }]])
	];
}

/* ------------------------------------------------------------------ energy shaders */
const NOISE = `
vec3 hash3(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453123); }
float noise(vec3 p){
	vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(dot(hash3(i), f), dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
	               mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
	           mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
	               mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}
float fbm(vec3 p){ return noise(p) * 0.6 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }`;
const E_VERT = NOISE + `
uniform float uTime, uSeed, uAmp, uFreq, uFlow, uRise;
varying vec3 vN, vV, vP; varying float vNoise, vY;
void main(){
	vec3 p = position; vP = position;
	float n = fbm(p * uFreq + vec3(uSeed, uSeed * 0.37 - uTime * uFlow, uTime * 0.31 * uFlow));
	vNoise = n; vY = p.y;
	float lick = max(0.0, p.y) * uRise;                       // flames reach upward
	p += normal * n * uAmp * (1.0 + lick * 2.0); p.y += lick * (0.5 + n) * 0.9;
	vec4 mv = modelViewMatrix * vec4(p, 1.0);
	vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
	gl_Position = projectionMatrix * mv;
}`;
const E_FRAG_GLOW = NOISE + `
uniform vec3 uCore, uMid, uOuter; uniform float uGain, uAlpha, uTime, uSeed, uFreq, uFlow, uFire;
varying vec3 vN, vV, vP; varying float vNoise, vY;
void main(){
	float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
	// living plasma: bright filaments crawling over the surface, a hot heart, a coloured rim
	vec3 q = vP * uFreq * 1.5 + vec3(uSeed, -uTime * uFlow * 0.55, uTime * 0.23 * uFlow);
	q += fbm(q * 0.7 + 3.1) * 0.9;
	float fil = pow(1.0 - abs(fbm(q)), 6.0);
	vec3 c = mix(uMid * 0.32, uOuter * 0.8, smoothstep(0.2, 0.95, f + vNoise * 0.25));
	c += uMid * fil * 1.25 + uCore * fil * fil * 0.45;
	c += uCore * smoothstep(0.3, 0.0, f - vNoise * 0.2) * 0.1;
	float a = smoothstep(1.0, 0.6, f) * (0.7 + vNoise * 0.5 + fil * 0.6);
	if(uFire > 0.5){
		float h = clamp(vY * 0.45 + 0.4, 0.0, 1.0);
		c = mix(c, uOuter * 0.85, h * 0.7);
		a *= smoothstep(1.35, 0.15, vY + vNoise * 1.1 + (1.0 - fil) * 0.25);
	}
	gl_FragColor = vec4(c * a * uGain * uAlpha, 1.0);
}`;
const E_FRAG_DARK = `
uniform vec3 uCore, uMid, uOuter; uniform float uGain, uAlpha;
varying vec3 vN, vV, vP; varying float vNoise, vY;
void main(){
	float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
	float rim = pow(f, 2.6);
	vec3 c = mix(vec3(0.0), uMid * uGain * 1.6, rim) + uOuter * pow(f, 7.0) * 2.0;
	gl_FragColor = vec4(c, uAlpha * clamp(0.92 + rim, 0.0, 1.0));
}`;
function energyMat(dark){
	return new THREE.ShaderMaterial({
		uniforms: { uTime: { value: 0 }, uSeed: { value: 0 }, uAmp: { value: 0.14 }, uFreq: { value: 1.6 }, uFlow: { value: 1 }, uRise: { value: 0 }, uGain: { value: 1.5 }, uAlpha: { value: 1 }, uFire: { value: 0 },
			uCore: { value: new THREE.Color('#ffffff') }, uMid: { value: new THREE.Color('#9fe6ff') }, uOuter: { value: new THREE.Color('#6f5cff') } },
		vertexShader: E_VERT, fragmentShader: dark ? E_FRAG_DARK : E_FRAG_GLOW,
		transparent: true, depthWrite: !!dark, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.FrontSide
	});
}

/* how each technique looks: amp / freq / flow of the surface, upward licking, gain, and whether it is a dark body */
const STYLE = {
	raw:          { amp: 0.20, freq: 1.5, flow: 0.9, rise: 0, gain: 0.6 },
	'thermal+':   { amp: 0.32, freq: 1.7, flow: 2.4, rise: 0.75, gain: 1.15, fire: true },
	'thermal-':   { amp: 0.03, freq: 2.0, flow: 0.2, rise: 0, gain: 0.9, crystal: true },
	'kinetic+':   { amp: 0.10, freq: 2.6, flow: 3.2, rise: 0, gain: 1.05, stretch: true },
	'kinetic-':   { amp: 0.06, freq: 1.2, flow: 0.25, rise: 0, gain: 1.1 },
	'gravity+':   { amp: 0.07, freq: 1.3, flow: 0.6, rise: 0, gain: 1.2, dark: true, disk: true },
	'gravity-':   { amp: 0.16, freq: 1.3, flow: 1.2, rise: 0, gain: 1.0, disk: true },
	'light+':     { amp: 0.05, freq: 3.0, flow: 2.0, rise: 0, gain: 1.5, rays: true },
	'light-':     { amp: 0.14, freq: 1.6, flow: 0.8, rise: 0, gain: 1.0, dark: true },
	'antimagic+': { amp: 0.26, freq: 3.4, flow: 1.6, rise: 0, gain: 1.4, dark: true },
	'antimagic-': { amp: 0.12, freq: 1.8, flow: 1.0, rise: 0, gain: 1.1 },
	'spatial+':   { amp: 0.08, freq: 2.2, flow: 1.4, rise: 0, gain: 1.0 },
	'spatial-':   { amp: 0.04, freq: 2.2, flow: 0.6, rise: 0, gain: 1.2, crystal: true },
	'infinity+':  { amp: 0.10, freq: 1.2, flow: 0.5, rise: 0, gain: 1.2, halo: true },
	'infinity-':  { amp: 0.10, freq: 1.2, flow: 0.5, rise: 0, gain: 1.2, halo: true },
	'construction+': { amp: 0.05, freq: 2.4, flow: 0.3, rise: 0, gain: 1.1, crystal: true },
	'construction-': { amp: 0.18, freq: 2.4, flow: 1.2, rise: 0, gain: 1.2 }
};
function styleOf(b){
	const dt = b.tech ? ME.dominantTech(b) : null;
	if(!dt) return { key: 'raw', st: STYLE.raw };
	const key = dt.id + (dt.s < 0 ? '-' : '+');
	return { key, st: STYLE[key] || STYLE.raw };
}

const GEO = {};
function shapeGeo(shape){
	if(GEO[shape]) return GEO[shape];
	const def = ME.SHAPES[shape];
	if(!def || !def.poly || shape === 'sphere') return GEO[shape] = GEO.sphere || (GEO.sphere = new THREE.IcosahedronGeometry(1, 5));
	const s = new THREE.Shape();
	def.poly.forEach((p, i) => { if(i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); });
	s.closePath();
	if(def.hole){ const h = new THREE.Path(); h.absellipse(0, 0, 1.2 * def.hole, 1.2 * def.hole, 0, TAU, true); s.holes.push(h); }
	const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 3, curveSegments: 10 });
	g.translate(0, 0, -0.17); g.rotateX(Math.PI / 2); g.computeVertexNormals();
	return GEO[shape] = g;
}

/* a soft round glow, shared by every halo and flare */
let _glowTex = null;
function glowTex(){
	if(_glowTex) return _glowTex;
	const c = document.createElement('canvas'); c.width = c.height = 128;
	const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
	return _glowTex = new THREE.CanvasTexture(c);
}
function glowSprite(opacity){
	const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffffff, transparent: true, opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
	sp.renderOrder = 17; return sp;
}
const spikeGeo = (() => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.34, 1, 0.34); return g; })();

/* ================================================================== the magic system */
export class Magic {
	constructor(scene){
		this.scene = scene;
		this.W = ME.createWorld();
		ME.CONFIG.construct.gravity = 0;         // the plane is the ground: nothing "falls" along it
		this.lifts = new Map();      // per cast: the 3D line its energy flies along
		this.triggers = 0; this.acc = 0; this.cd = new Array(10).fill(0); this.cdMax = new Array(10).fill(1);
		this.enemyList = [];
		const P = G.player;
		this.owner = { id: 'player', entity: P.e2, facing: () => 1, alive: () => !P.dead };
		this.host = this.makeHost();
		this.loadSlots();
		this.initView(scene);
	}

	/* ---------------------------------------------------------------- saves */
	loadSlots(){
		let pd = null, own = null;
		try { pd = JSON.parse(localStorage.getItem('magicBattle_playerData') || 'null'); } catch(e){}
		try { own = JSON.parse(localStorage.getItem(SLOT_KEY) || 'null'); } catch(e){}
		this.pd = pd && Array.isArray(pd.spells) ? pd : null;
		const usable = (s) => !!(s && (ME.isMagicSpell(s) || ME.isWeaponSlot(s)));
		let slots = null;
		if(this.pd && this.pd.spells.filter(usable).length >= 1) slots = this.pd.spells.slice(0, 10).map(s => usable(s) ? s : null);
		else if(Array.isArray(own)) slots = own.slice(0, 10).map(s => usable(s) ? s : null);
		this.usingSave = !!(this.pd && slots && slots === slots && this.pd.spells.filter(usable).length >= 1);
		if(!slots) slots = [];
		while(slots.length < 10) slots.push(null);
		// empty slots show the default technique spells (and a weapon) so every technique can be tried; they are only
		// written to the save if you edit them
		const defs = defaultSlots().filter(s => { if(ME.isMagicSpell(s)){ const r = ME.validate(s, this.profile()); if(!r.ok){ console.warn('[3D] default spell skipped:', s.name, r.errors && r.errors[0]); return false; } } return true; });
		const hasWeapon = slots.some(s => s && ME.isWeaponSlot(s));
		for(const d of defs){
			if(ME.isWeaponSlot(d) ? hasWeapon : slots.some(s => s && s.name === d.name)) continue;
			const i = slots.indexOf(null); if(i < 0) break;
			slots[i] = d;
		}
		this.slots = slots;
		this.magicProfile = (this.pd && this.pd.magicProfile) || null;
		const bs = (this.pd && this.pd.baseStats) || {}, at = (this.pd && this.pd.attributes) || {};      // attributes since the item rework; baseStats in older saves
		this.stats = { magicPower: Math.max(10, at.power || bs.magicPower || 20), magicControl: Math.max(5, at.control || bs.magicControl || 12) };
	}
	saveSlot(i, def){
		this.slots[i] = def;
		try {
			if(this.usingSave){
				const pd = JSON.parse(localStorage.getItem('magicBattle_playerData') || 'null');
				if(pd && Array.isArray(pd.spells) && i < 5){ pd.spells[i] = def; localStorage.setItem('magicBattle_playerData', JSON.stringify(pd)); return; }      // the save holds the 5 innate slots; the rest stay 3D-only
			}
			localStorage.setItem(SLOT_KEY, JSON.stringify(this.slots));
		} catch(e){ console.warn(e); }
	}
	profile(){
		const st = this.stats || { magicPower: 20, magicControl: 12 };
		// the sandbox is for testing: every technique is fully unlocked here (4 points each), whatever the save has spent.
		// This allocation is never written back to the save.
		if(!this.sandboxProfile){ const al = {}; const list = ME.Techniques.list(); for(const d of list) al[d.id] = 4; this.sandboxProfile = { techniquePoints: list.length * 4, allocations: al, negativePower: true }; }
		const mp = this.sandboxProfile;
		return ME.deriveProfile({ magicControl: st.magicControl, magicPower: st.magicPower, maxMana: G.player.maxMana, sandbox: true, overflow: true, magicProfile: mp });
	}

	/* ---------------------------------------------------------------- host: the 3D world as the engine sees it */
	makeHost(){
		const P = G.player, self = this;
		const actorOf = (e) => (e && e.a) || null;
		return {
			onMagicError: (rec) => console.warn('[magic]', rec.where, rec.msg),
			mouseWorld: () => ({ x: G.aim.x * PX, y: G.aim.z * PX }),
			mouseHeld: (owner) => (!owner || owner.id === 'player') && !!G.input.castHeld,
			getEnemies: () => self.enemyList,
			getAllies: () => [],
			/* Spells have a height here. While the engine is working on one body of energy, a creature well above or
			   below it is out of its reach — so a bolt along the ground passes under a flying imp unless you aim up. */
			hitRect: (e) => {
				const r = { x: e.x, y: e.y, w: e.w || 1, h: e.h || 1 }, a = e.a, b = self.W._curBody;
				if(a && b && !b.isZone && !b.spatial && a !== P){
					const v = self.vis.get(b.id);
					if(v){ const R = ME.bodyRadius(b) / PX + 0.35; if(v.h + R < a.pos.y - 0.2 || v.h - R > a.pos.y + a.height + 0.2){ r.x = 1e9; r.y = 1e9; } }
				}
				return r;
			},
			/* the floor is solid too: energy that has flown down onto it has hit something, as it does on a wall */
			isSolid: (x, y) => { if(solidAt(x / PX, y / PX)) return true; const b = self.W._curBody; if(b && b.alive && !b.isZone){ const v = self.vis.get(b.id); if(v && v.onFloor) return true; } return false; },
			inBounds: (x, y) => Math.hypot(x, y) < (ARENA_R + 30) * PX,
			isPlayer: (e) => e === P.e2,
			damageEnemy: (e, dmg, info) => {
				const a = actorOf(e); if(!a || a.dead || !(dmg > 0)) return;
				if(a === P){ P.hurt(dmg, {}); return; }
				info = info || {};
				const mult = RUNE_SPELL_K * (1 + (self.stats.magicPower - 10) * 0.04);
				a.hurt(dmg * mult, { magic: true, dot: info.dot, color: info.color || '#9fe6ff' });
			},
			heal: (e, amt) => { const a = actorOf(e); if(a){ a.hp = Math.min(a.maxHp, a.hp + amt); G.fx.number(new THREE.Vector3(a.pos.x, a.pos.y + a.height + 0.4, a.pos.z), '+' + Math.round(amt), '#7dffb5'); } },
			applyImpulse: (e, ix, iy) => { const a = actorOf(e); if(!a) return; const k = a.isBoss ? 0.25 : 2; a.kb.x += ix * k; a.kb.z += iy * k; },
			knockback: (e, ix, iy) => { const a = actorOf(e); if(!a) return; const k = a.isBoss ? 0.25 : 2; a.kb.x += ix * k; a.kb.z += iy * k; },
			drainEnergy: (owner, amount) => { if(G.opts.infiniteMana) return amount; const got = Math.max(0, Math.min(P.mana, amount)); P.mana -= got; return got; },
			drainTotal: () => 0,
			getForeignProjectiles: () => G.shots,
			foreignAlive: (p) => !!p && !p.dead,
			removeForeign: (p) => { if(p && !p.dead){ p.dead = true; G.fx.burst(p.pos.x, p.pos.y, p.pos.z, '#2a2a2a', 8, 5); } },
			shake: (k) => G.fx.shake(Math.min(0.5, k * 0.05)),
			say: () => {}, announce: () => {},
			triggerCount: () => self.triggers,
			getWeapon: () => ({ id: P.weaponId, name: P.weapon ? P.weapon.name : P.weaponId }),
			weaponSegment: () => {
				const h = P.j.handR.getWorldPosition(_a), t = _b.set(0, P.wepLen, 0); P.j.wep.localToWorld(t);
				return { x0: h.x * PX, y0: h.z * PX, x1: t.x * PX, y1: t.z * PX };
			},
			applyStatus: (e, type, mag, dur) => {
				const a = actorOf(e); if(!a) return false;
				if(a === P){ if(type === 'chill' || type === 'slowed') P.slowT = Math.max(P.slowT, dur); if(type === 'stunned') P.stunT = Math.max(P.stunT, dur); return type !== 'burn'; }
				const boss = !!a.isBoss;
				switch(type){
					case 'burn': a.burn = { dps: Math.max(1, mag) * RUNE_SPELL_K, t: Math.max(a.burn ? a.burn.t : 0, dur) }; return true;
					case 'chill': a.slowT = Math.max(a.slowT, boss ? Math.min(dur, 0.7) : dur); if(mag >= 1 && !boss){ a.stunT = Math.max(a.stunT, Math.min(dur, 1.5)); a.frozenT = a.stunT; } return true;
					case 'slowed': case 'obscured': a.slowT = Math.max(a.slowT, boss ? Math.min(dur, 0.7) : dur); return true;
					case 'dazzle': a.slowT = Math.max(a.slowT, dur * (boss ? 0.2 : 0.6)); return true;
					case 'bound': if(boss) return true; a.stunT = Math.max(a.stunT, dur); return true;
				}
				return false;
			},
			clearStatus: (e, type) => { const a = actorOf(e); if(a && type === 'bound' && a.stunT > 0.05) a.stunT = 0.05; },
			teleport: (e, cx, cy) => { const a = actorOf(e); if(!a || a.isBoss) return false; if(solidAt(cx / PX, cy / PX)) return false; a.pos.x = cx / PX; a.pos.z = cy / PX; G.fx.burst(a.pos.x, a.pos.y + 1, a.pos.z, '#b08cff', 16, 8); return true; },
			bounce: (e, nx, ny, rest) => { const a = actorOf(e); if(!a || a.isBoss) return; const vx = a.vel.x, vz = a.vel.z, vn = vx * nx + vz * ny; if(vn < -0.3){ a.kb.x -= (1 + rest) * vn * nx; a.kb.z -= (1 + rest) * vn * ny; } }
		};
	}

	/* ---------------------------------------------------------------- casting */
	cast(i){
		const P = G.player, sp = this.slots[i];
		if(!sp || P.dead || P.stunT > 0) return false;
		if(!ME.isMagicSpell(sp)) return false;
		if(this.cd[i] > 0) return false;
		const prof = this.profile(), rep = ME.validate(sp, prof);
		if(!rep.ok){ G.ui.toast('⚠ ' + (rep.errors[0] ? rep.errors[0].text : 'This spell is not finished yet')); return false; }
		const cost = Math.round(rep.upfront != null ? rep.upfront : rep.cost);
		if(!G.opts.infiniteMana && P.mana < cost){ G.ui.toast('Need ' + cost + ' energy'); return false; }
		if((rep.peakOutput || 0) > (prof.maxOutput || 0)) prof.maxOutput = rep.peakOutput + 1;
		// face the cursor and cast from the raised hand
		P.aimFaceT = 0.45; P.castT = 0.38;
		const dx = G.aim.x - P.pos.x, dz = G.aim.z - P.pos.z, d = Math.hypot(dx, dz) || 1;
		const hand = { x: (P.pos.x + dx / d * 0.75) * PX, y: (P.pos.z + dz / d * 0.75) * PX };
		const handY = P.pos.y + 1.2, aimY = G.aimY == null ? CHEST : G.aimY;
		P.castPitch = Math.atan2(aimY - handY, d);
		const res = this.W.cast(sp, { profile: prof, owner: this.owner, host: this.host, spawnAt: hand });
		if(!res.ok){ G.ui.toast(res.error || 'Cannot cast'); return false; }
		// the line this cast flies along: from the hand to the point the cursor is on (the ground, a foe, or the air)
		if(res.instance){
			this.lifts.set(res.instance.id, { ox: hand.x / PX, oz: hand.y / PX, oy: handY, ax: G.aim.x, az: G.aim.z, ay: aimY });
			if(this.lifts.size > 120){ const live = new Set(this.W.instances.map(q => q.id)); for(const k of this.lifts.keys()) if(!live.has(k)) this.lifts.delete(k); }
		}
		if(!G.opts.infiniteMana) P.mana -= cost;
		const cdF = Math.max(6, ME.castCooldownFrames ? ME.castCooldownFrames(sp) : 20);
		this.cd[i] = this.cdMax[i] = cdF / 60;
		G.fx.burst(hand.x / PX, handY, hand.y / PX, '#bfe8ff', 8, 4, 0.7);
		return true;
	}
	endAll(){ this.W.clearOwner('player'); G.ui.toast('All spells ended'); }
	trigger(){ this.triggers++; }
	onWeaponHit(){}

	openForge(i){
		if(!window.MagicForge) { G.ui.toast('The Rune Forge failed to load'); return; }
		const cur = this.slots[i];
		if(cur && ME.isWeaponSlot(cur)){ G.ui.toast('That slot holds a weapon — pick a spell slot'); return; }
		const spell = ME.isMagicSpell(cur) ? JSON.parse(JSON.stringify(cur)) : ME.blankSpell('Spell ' + (i === 9 ? '0' : i + 1));
		window.MagicForge.open({
			slot: i, slotLabel: 'Slot ' + (i === 9 ? '0' : i + 1) + ' · 3D', spell, profile: this.profile(),
			onSave: (def) => { delete def.isUltimate; this.saveSlot(i, def); G.ui.renderHotbar(); },
			onClear: () => { this.saveSlot(i, null); G.ui.renderHotbar(); },
			onProfileChange: (mp) => { this.sandboxProfile = mp; },
			onClose: () => { G.ui.renderHotbar(); }
		});
	}

	/* ---------------------------------------------------------------- simulation step (fixed 60 Hz, like the 2D game) */
	update(dt){
		for(let i = 0; i < 10; i++) if(this.cd[i] > 0) this.cd[i] -= dt;
		this.enemyList.length = 0;
		for(const e of G.enemies) if(!e.dead && !e.untargetable) this.enemyList.push(e.e2);
		this.acc = Math.min(this.acc + dt, 0.05);
		while(this.acc >= 1 / 60){ this.W.update(1 / 60, this.host); this.acc -= 1 / 60; }
		this.updateView(dt);
	}

	/* ================================================================ the 3D view */
	initView(scene){
		this.vis = new Map(); this.cons = new Map(); this.seenFx = new WeakSet(); this.trailCount = 0;
		this.group = new THREE.Group(); scene.add(this.group);
		// the engine's own drawing, projected on the floor as cast light
		const S = this.layerSize = 1024, HALF = this.layerHalf = 32;
		this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = S;
		this.ctx = this.canvas.getContext('2d');
		this.layerTex = new THREE.CanvasTexture(this.canvas); this.layerTex.colorSpace = THREE.SRGBColorSpace;
		this.layer = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.ShaderMaterial({
			uniforms: { uMap: { value: this.layerTex } },
			vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
			fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); float m = smoothstep(0.5, 0.36, length(vUv - 0.5)); gl_FragColor = vec4(pow(c.rgb, vec3(2.2)) * 1.25, c.a * m * 0.85); }',
			transparent: true, depthWrite: false
		}));
		this.layer.rotation.x = -Math.PI / 2; this.layer.position.y = 0.045; this.layer.renderOrder = 5;
		scene.add(this.layer);
		// lights carried by the strongest energy
		this.lights = [];
		for(let i = 0; i < 4; i++){ const L = new THREE.PointLight(0xffffff, 0, 16, 1.8); scene.add(L); this.lights.push(L); }
		this.matGlow = energyMat(false); this.matDark = energyMat(true);
		this.ringGeo = new THREE.TorusGeometry(1, 0.045, 8, 48);
		this.discGeo = new THREE.CircleGeometry(1, 40);
		this.zoneGeo = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true); this.zoneGeo.translate(0, 0.5, 0);
		this.crystalGeo = new THREE.IcosahedronGeometry(1, 1); this.crystalGeo = this.crystalGeo.toNonIndexed(); this.crystalGeo.computeVertexNormals();
	}

	makeVisual(b){
		const g = new THREE.Group();
		const L0 = this.lifts.get(b.inst);
		const v = { g, id: b.id, key: '', shape: '', mesh: null, extra: null, h: L0 ? L0.oy : CHEST, seed: (b.seed || Math.random() * 100) % 97, born: G.time };
		this.group.add(g);
		return v;
	}
	restyle(v, b){
		const { key, st } = styleOf(b);
		const zone = !!b.isZone, sp = b.spatial ? b.spatial.kind : '';
		const shape = zone ? 'zone' : sp ? sp : (b.shape && b.shape !== 'raw' && ME.SHAPES[b.shape] && ME.SHAPES[b.shape].poly ? b.shape : 'raw');
		if(v.key === key && v.shape === shape) return;
		v.key = key; v.shape = shape; v.st = st;
		v.g.clear(); v.extra = null; v.mesh = null; v.twin = null; v.halo = null; v.flare = null; v.crystalMat = null;
		if(v.mat) v.mat.dispose();
		const mat = v.mat = (st.dark ? this.matDark : this.matGlow).clone();
		mat.uniforms.uSeed.value = v.seed; mat.uniforms.uAmp.value = st.amp; mat.uniforms.uFreq.value = st.freq; mat.uniforms.uFlow.value = st.flow; mat.uniforms.uRise.value = st.rise; mat.uniforms.uGain.value = st.gain;
		if(zone){
			mat.uniforms.uAmp.value = 0; mat.side = THREE.DoubleSide;
			const wall = new THREE.Mesh(this.zoneGeo, new THREE.ShaderMaterial({
				uniforms: { uColor: mat.uniforms.uMid, uTime: mat.uniforms.uTime },
				vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
				fragmentShader: 'uniform vec3 uColor; uniform float uTime; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 2.2); float s = 0.6 + 0.4 * sin(vUv.x * 240.0 + uTime * 2.0 + vUv.y * 9.0); gl_FragColor = vec4(uColor * a * s * 0.9, 1.0); }',
				transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
			}));
			v.g.add(wall); v.mesh = wall; return;
		}
		if(sp === 'portal'){
			const mk = () => {
				const p = new THREE.Group();
				const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#b08cff').multiplyScalar(2.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
				const disc = new THREE.Mesh(this.discGeo, new THREE.ShaderMaterial({
					uniforms: { uTime: mat.uniforms.uTime, uColor: mat.uniforms.uMid },
					vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
					fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying vec2 vUv; void main(){ float r = length(vUv) * 2.0; float a = atan(vUv.y, vUv.x); float sw = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * 5.0); vec3 c = mix(vec3(0.02, 0.0, 0.06), uColor, sw * r * r); gl_FragColor = vec4(c * 1.4, smoothstep(1.0, 0.9, r) * 0.92); }',
					transparent: true, depthWrite: false, side: THREE.DoubleSide
				}));
				p.add(disc, ring); return p;
			};
			v.mesh = mk(); v.twin = mk(); v.g.add(v.mesh); this.group.add(v.twin); return;
		}
		if(sp === 'surface'){
			const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
				uniforms: { uTime: mat.uniforms.uTime },
				vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
				fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float g = step(0.9, fract(vUv.x * 12.0)) + step(0.9, fract(vUv.y * 5.0 + uTime * 0.4)); float e = smoothstep(0.5, 0.42, abs(vUv.x - 0.5)) ; gl_FragColor = vec4(vec3(0.45, 0.9, 1.0) * (0.25 + g * 0.8) * e, 1.0); }',
				transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
			}));
			v.g.add(m); v.mesh = m; return;
		}
		const rawLike = shape === 'raw' || shape === 'sphere';
		v.rawLike = rawLike;
		mat.uniforms.uFire.value = st.fire && rawLike ? 1 : 0;
		if(rawLike && st.crystal){
			// solid crystal: a cluster of faceted spikes around a heart
			const cm = v.crystalMat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x3a7ac8, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.92 });
			const grp = new THREE.Group();
			grp.add(new THREE.Mesh(this.crystalGeo, cm)); grp.children[0].scale.setScalar(0.62);
			let sd = v.seed * 1000 + 7;
			const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
			for(let i = 0; i < 7; i++){ const m = new THREE.Mesh(spikeGeo, cm); m.scale.setScalar(0.55 + rnd() * 0.55); m.rotation.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28); grp.add(m); }
			v.mesh = grp; v.g.add(grp);
		} else {
			const geo = shapeGeo(rawLike ? 'sphere' : shape);
			if(!rawLike){ mat.uniforms.uAmp.value = Math.min(st.amp, 0.07); mat.uniforms.uRise.value = 0; }
			if(!rawLike && st.crystal){ v.crystalMat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x3a7ac8, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.92 }); v.mesh = new THREE.Mesh(geo, v.crystalMat); }
			else v.mesh = new THREE.Mesh(geo, mat);
			v.g.add(v.mesh);
		}
		// a soft halo around every body, and a cross flare on Light
		v.halo = glowSprite(st.dark ? 0.2 : 0.26); v.g.add(v.halo);
		if(st.rays){ v.flare = [glowSprite(0.85), glowSprite(0.85)]; v.g.add(v.flare[0], v.flare[1]); }
		if(st.disk){
			const d = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.2, 48), new THREE.ShaderMaterial({
				uniforms: { uTime: mat.uniforms.uTime, uColor: mat.uniforms.uMid },
				vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
				fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying vec2 vP; void main(){ float r = length(vP); float a = atan(vP.y, vP.x); float s = 0.5 + 0.5 * sin(a * 2.0 - uTime * 4.0 + r * 6.0); float e = smoothstep(2.2, 1.6, r) * smoothstep(1.25, 1.45, r); gl_FragColor = vec4(uColor * (0.5 + s) * e * 1.6, 1.0); }',
				transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
			}));
			d.rotation.x = -Math.PI / 2 + 0.35; v.g.add(d); v.extra = d;
		}
		if(st.halo){
			const h = new THREE.Group();
			for(let i = 0; i < 2; i++){ const r = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); r.scale.setScalar(1.5); r.rotation.x = Math.PI / 2 + (i ? 0.9 : -0.9); h.add(r); }
			v.g.add(h); v.extra = h;
		}
	}

	bodyHeight(b, v, dt){
		const x = b.x / PX, z = b.y / PX, L = this.lifts.get(b.inst);
		let target = CHEST, flat = true;
		if(L){
			// ride the cast's line: level toward a spot on the ground, climbing (or diving) toward a point in the air
			const dx = L.ax - L.ox, dz = L.az - L.oz, len2 = dx * dx + dz * dz;
			const t = len2 > 0.01 ? clamp(((x - L.ox) * dx + (z - L.oz) * dz) / len2, 0, L.ay > L.oy + 0.3 ? 4 : 1) : 1;      // past its mark a rising shot keeps climbing; a level or falling one holds
			target = L.oy + (L.ay - L.oy) * (L.ay < 0.5 ? Math.min(1, t / 0.85) : t);      // a shot at the floor is down a little before its mark
			flat = Math.abs(L.ay - CHEST) < 0.7;
			// aimed at the floor: come down until the energy rests on it
			if(L.ay < 0.5){ const R = Math.max(0.08, ME.bodyRadius(b) / PX) * 0.7; target = Math.max(target, R); v.floorAt = R; } else v.floorAt = -1;
			// energy that has been turned away from that line keeps the height it has
			const sp = Math.hypot(b.vx, b.vy);
			if(sp > 0.5 && len2 > 0.01 && (b.vx * dx + b.vy * dz) / (sp * Math.sqrt(len2)) < 0.25) target = v.h;
			target = clamp(target, v.floorAt > 0 ? v.floorAt : 0.35, 45);
		}
		if(flat){
			// aimed along the ground: lean toward a nearby foe's middle so a level shot still meets what it was sent at
			let best = 7;
			for(const e of G.enemies){
				if(e.dead) continue;
				const d = Math.hypot(e.pos.x - x, e.pos.z - z) - e.radius;
				const mid = e.pos.y + e.height * 0.5;
				if(Math.abs(mid - target) > 2.4) continue;      // a high flyer has to be aimed at
				if(d < best){ best = d; target = target + (mid - target) * clamp(1 - d / 7, 0, 1); }
			}
		}
		v.h = damp(v.h, target, 14, dt);
		// it strikes the floor while it is still travelling; energy that has come to rest just lies there
		const down = v.floorAt > 0 && v.h <= v.floorAt + 0.12;
		v.floorT = down ? (v.floorT || 0) + dt : 0;
		v.onFloor = down && (v.floorT < 0.3 || Math.hypot(b.vx, b.vy) > 0.6);
		if(v.onFloor && !v.floorFx){ v.floorFx = true; G.fx.ring(x, z, 0.2, 1.2 + v.floorAt * 3, 0.3, '#' + v.mat.uniforms.uMid.value.getHexString()); for(let i = 0; i < 6; i++) G.fx.puff(x + rand(-0.3, 0.3), 0.1, z + rand(-0.3, 0.3), { vx: rand(-2, 2), vy: rand(0.5, 1.5), vz: rand(-2, 2), life: 0.6, size: 0.4, size2: 1.2, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.35 }); }
		return v.h;
	}

	updateView(dt){
		const W = this.W, t = G.time, fx = G.fx, live = new Set();
		const n = W.bodies.length, budget = n < 40 ? 1 : n < 120 ? 0.45 : 0.15;
		const top = [];
		let shown = 0;
		for(const b of W.bodies){
			if(!b.alive) continue;
			if(shown >= 260) break;
			shown++; live.add(b.id);
			let v = this.vis.get(b.id);
			if(!v){ v = this.makeVisual(b); this.vis.set(b.id, v); }
			this.restyle(v, b);
			const col = ME.bodyColors(b), u = v.mat.uniforms;
			u.uCore.value.set(col.core); u.uMid.value.set(col.mid); u.uOuter.value.set(col.outer); u.uTime.value = t;
			const R = Math.max(0.08, ME.bodyRadius(b) / PX), x = b.x / PX, z = b.y / PX;
			const fade = b.dying ? clamp(1 - b.dying, 0, 1) : clamp((t - v.born) * 8, 0, 1);
			u.uAlpha.value = fade;
			if(v.shape === 'zone'){
				v.g.position.set(x, 0, z); v.mesh.scale.set(R, 1.6 + Math.min(4, R * 0.12), R);
				continue;
			}
			const y = this.bodyHeight(b, v, dt);
			v.g.position.set(x, y, z);
			if(v.shape === 'portal'){
				const s = b.spatial, r = Math.max(0.5, (s.r || 40) / PX);
				const x1 = s.x1 / PX, z1 = s.y1 / PX, face = Math.atan2(x1 - x, z1 - z);
				v.g.position.y = 1.3; v.mesh.scale.set(r * 0.75, r * 1.25, r); v.mesh.rotation.y = face;
				v.twin.position.set(x1, 1.3, z1); v.twin.scale.copy(v.mesh.scale); v.twin.rotation.y = face + Math.PI;
				if(Math.random() < 0.5 * budget){ const a = rand(0, TAU); fx.glow(x + Math.cos(a) * r * 0.6 * Math.cos(face), 1.3 + Math.sin(a) * r, z - Math.cos(a) * r * 0.6 * Math.sin(face), { life: 0.5, size: 0.25, size2: 0.02, color: PAL.violet, color2: PAL.raw2, drag: 1 }); }
				continue;
			}
			if(v.shape === 'surface'){
				const s = b.spatial, half = Math.max(0.6, (s.half || 60) / PX);
				v.g.position.y = 1.3; v.mesh.scale.set(half * 2, 2.6, 1); v.mesh.rotation.y = -(s.ang || 0);
				continue;
			}
			const st = v.st, shaped = !v.rawLike;
			const vx = b.vx * 60 / PX, vz = b.vy * 60 / PX, spd = Math.hypot(vx, vz);
			if(shaped){
				v.g.rotation.y = -(b.angle || 0);
				v.mesh.scale.setScalar(R * 0.62);
				if(v.crystalMat){ v.crystalMat.color.set(col.core).lerp(_c.set(col.mid), 0.45); v.crystalMat.emissive.set(col.outer); v.crystalMat.opacity = 0.92 * fade; }
			} else {
				let sx = R, sz = R, sy = R;
				if(st.stretch && spd > 2){ v.g.rotation.y = Math.atan2(vx, vz); sz = R * (1 + Math.min(2.2, spd * 0.07)); sx = R * 0.8; }
				if(st.fire) sy = R * 1.25;
				v.mesh.scale.set(sx, sy, sz);
				if(v.crystalMat){ v.mesh.rotation.y += dt * 0.9; v.mesh.rotation.x += dt * 0.4; v.crystalMat.color.set(col.core).lerp(_c.set(col.mid), 0.45); v.crystalMat.emissive.set(col.outer); v.crystalMat.opacity = 0.92 * fade; }
			}
			if(v.halo){ v.halo.material.color.set(col.outer); v.halo.material.opacity = (st.dark ? 0.2 : 0.26) * fade; const hs = R * (st.dark ? 4.4 : 3.6) * (1 + Math.sin(t * 7 + v.seed) * 0.06); v.halo.scale.set(hs, hs, 1); }
			if(v.flare){ const pp = 1 + Math.sin(t * 11 + v.seed) * 0.15; v.flare[0].scale.set(R * 9 * pp, R * 0.55, 1); v.flare[1].scale.set(R * 0.55, R * 6 * pp, 1); v.flare[0].material.opacity = v.flare[1].material.opacity = 0.85 * fade; }
			// a ribbon of light behind anything that flies
			if(spd > 3.5 && (v.trail || this.trailCount < 70)){
				if(!v.trail){ v.trail = fx.trail(col.mid, 20, 0.34); this.trailCount++; }
				v.trail.setColor(st.dark ? col.outer : col.mid);
				const w = Math.max(0.12, R * 0.6); v.trail.push(_a.set(x, y - w, z), _b.set(x, y + w, z));
			}
			if(v.extra){ v.extra.rotation.z += dt * (st.disk ? 2.2 : 0); if(st.halo){ v.extra.rotation.y += dt * 1.4; } v.extra.scale.setScalar(R); }
			v.lastR = R; top.push({ b, x, y, z, R, col });
			// particles per technique
			if(Math.random() < budget){
				const k = v.key, px = x + rand(-R, R) * 0.6, py = y + rand(-R, R) * 0.5, pz = z + rand(-R, R) * 0.6;
				if(k === 'thermal+'){ fx.fire(x, y - R * 0.2, z, 2 + (R > 0.7 ? 1 : 0), Math.min(2.4, 0.55 + R * 1.5), { vx: -vx * 0.15, vz: -vz * 0.15, smoke: R > 0.6, spread: R * 0.5 }); if(Math.random() < 0.2) fx.embers(x, y, z, 1, 3); }
				else if(k === 'thermal-'){ fx.glow(px, py, pz, { vx: rand(-0.4, 0.4) - vx * 0.1, vy: rand(-1.2, -0.2), vz: rand(-0.4, 0.4) - vz * 0.1, life: rand(0.5, 1.1), size: rand(0.12, 0.3), size2: 0.02, color: PAL.white, color2: PAL.ice2, drag: 0.6, turb: 2 }); if(Math.random() < 0.3) fx.puff(px, py, pz, { vy: -0.4, life: 1, size: R * 0.8, size2: R * 2.4, color: PAL.ice, color2: PAL.ice2, alpha: 0.12, drag: 1 }); }
				else if(k === 'kinetic+' || k === 'kinetic-'){ fx.glow(px, py, pz, { vx: -vx * 0.35, vy: 0, vz: -vz * 0.35, life: 0.22, size: 0.22, size2: 0.02, color: _c.set(col.core).clone(), color2: _c2.set(col.mid).clone(), drag: 0 }); }
				else if(k === 'gravity+' || k === 'gravity-'){ const a = rand(0, TAU), rr = R * rand(1.6, 2.8), inw = k === 'gravity+' ? -1 : 1; fx.glow(x + Math.cos(a) * rr, y + rand(-0.4, 0.4) * R, z + Math.sin(a) * rr, { vx: Math.cos(a) * 2.2 * inw * R - Math.sin(a) * 2, vy: 0, vz: Math.sin(a) * 2.2 * inw * R + Math.cos(a) * 2, life: 0.55, size: 0.2, size2: 0.02, color: _c.set(col.mid).clone(), color2: PAL.black, drag: 0 }); }
				else if(k === 'light+'){ const a = rand(0, TAU), e = rand(-1, 1); fx.glow(x, y, z, { vx: Math.cos(a) * 7, vy: e * 5, vz: Math.sin(a) * 7, life: 0.2, size: 0.3, size2: 0.02, color: PAL.white, color2: PAL.gold, drag: 0 }); }
				else if(k === 'antimagic+' || k === 'light-'){ fx.puff(px, py, pz, { vx: rand(-0.6, 0.6), vy: rand(0.2, 1), vz: rand(-0.6, 0.6), life: 0.7, size: R * 0.7, size2: R * 0.1, color: PAL.black, color2: PAL.black, alpha: 0.7, drag: 1 }); if(Math.random() < 0.3) fx.glow(px, py, pz, { life: 0.18, size: 0.16, size2: 0.02, color: PAL.white, drag: 0 }); }
				else { fx.glow(px, py, pz, { vx: -vx * 0.2 + rand(-0.5, 0.5), vy: rand(-0.2, 0.9), vz: -vz * 0.2 + rand(-0.5, 0.5), life: rand(0.3, 0.7), size: rand(0.16, 0.34) * Math.min(2, 0.6 + R), size2: 0.02, color: _c.set(col.mid).clone(), color2: _c2.set(col.outer).clone(), drag: 1, turb: 3 }); }
			}
		}
		for(const [id, v] of this.vis){
			if(live.has(id)) continue;
			this.group.remove(v.g); if(v.twin) this.group.remove(v.twin); if(v.mat) v.mat.dispose(); if(v.crystalMat) v.crystalMat.dispose();
			if(v.trail){ fx.dropTrail(v.trail); this.trailCount--; }
			{
				const p = v.g.position, R = v.lastR || 0.4;
				if(v.key === 'thermal+'){ fx.fire(p.x, p.y, p.z, 10, 1 + R, { spread: R }); fx.embers(p.x, p.y, p.z, 10, 7); fx.flash(p.x, p.y, p.z, '#ff8a2a', 22, 0.2); }
				else if(v.key === 'thermal-'){ for(let i = 0; i < 12; i++){ const an = rand(0, TAU); fx.glow(p.x, p.y, p.z, { vx: Math.cos(an) * rand(2, 7), vy: rand(0, 5), vz: Math.sin(an) * rand(2, 7), life: rand(0.4, 0.8), size: rand(0.14, 0.3), size2: 0.02, color: PAL.white, color2: PAL.ice2, drag: 1, grav: 10 }); } }
				else if(v.key === 'light+'){ fx.ring(p.x, p.z, 0.2, 2 + R * 2, 0.25, '#fff2c0', p.y); fx.flash(p.x, p.y, p.z, '#fff2c0', 30, 0.18); }
			}
			if(v.shape !== 'zone' && v.shape !== 'portal' && v.shape !== 'surface') fx.burst(v.g.position.x, v.g.position.y, v.g.position.z, v.mat ? '#' + v.mat.uniforms.uMid.value.getHexString() : '#9fe6ff', 6, 4, 0.7);
			this.vis.delete(id);
		}
		// lights on the four strongest bodies
		top.sort((a, b) => b.R - a.R);
		for(let i = 0; i < this.lights.length; i++){
			const L = this.lights[i], q = top[i];
			if(!q){ L.intensity = damp(L.intensity, 0, 10, dt); continue; }
			L.position.set(q.x, q.y + 0.3, q.z); L.color.set(q.col.mid); L.intensity = damp(L.intensity, 14 + q.R * 22, 12, dt);
		}
		this.syncConstructs();
		this.mirrorFx();
		this.drawLayer();
	}

	syncConstructs(){
		const W = this.W, live = new Set();
		for(const c of (W.constructs || [])){
			if(!c.alive || !c.geo) continue;
			live.add(c.id);
			let m = this.cons.get(c.id);
			if(!m){
				const g = new THREE.Group();
				const hot = c.origin === 'thermal+', cold = c.origin === 'thermal-';
				const mat = cold ? new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.15, transmission: 0.5, thickness: 1, emissive: 0x2a6aa8, emissiveIntensity: 0.4 })
					: glowVeins(new THREE.MeshStandardMaterial({ map: tex(hot ? 'magma.jpg' : 'wall.jpg'), roughness: 0.85 }), hot ? 3 : 0.8);
				if(c.tint && c.tint.mid) mat.color.set(c.tint.mid);
				const h = clamp(Math.sqrt((c.geo.w || 80) * (c.geo.h || 80)) / PX * 0.7, 0.9, 3.4);
				for(const q of c.geo.parts){
					const box = new THREE.Mesh(new THREE.BoxGeometry(q.hw * 2 / PX, h, q.hh * 2 / PX), mat);
					box.position.set(q.cx / PX, h / 2, q.cy / PX); box.castShadow = box.receiveShadow = true; g.add(box);
				}
				g.scale.y = 0.01; this.group.add(g); m = { g, mat }; this.cons.set(c.id, m);
				G.fx.ring(c.x / PX, c.y / PX, 0.3, 2.5, 0.35, '#d9c7a8');
			}
			m.g.position.set(c.x / PX, 0, c.y / PX); m.g.rotation.y = -(c.angle || 0);
			m.g.scale.y = damp(m.g.scale.y, 1, 12, G.dt);
			if(m.mat.emissive && c.dmgFlash > 0) m.mat.emissiveIntensity = 0.4 + c.dmgFlash;
		}
		for(const [id, m] of this.cons){
			if(live.has(id)) continue;
			const p = m.g.position;
			for(let i = 0; i < 16; i++) G.fx.puff(p.x + rand(-1, 1), rand(0.2, 1.6), p.z + rand(-1, 1), { vx: rand(-2, 2), vy: rand(0.5, 2.5), vz: rand(-2, 2), life: 0.9, size: 0.5, size2: 1.6, color: PAL.smoke, color2: PAL.smoke2, alpha: 0.5 });
			this.group.remove(m.g); m.mat.dispose(); this.cons.delete(id);
		}
	}

	/* the engine's own sparks and pulse rings, lifted into 3D once each */
	mirrorFx(){
		const W = this.W, fx = G.fx; let cap = 70;
		for(const s of W.sparks){
			if(this.seenFx.has(s)) continue; this.seenFx.add(s);
			if(cap-- <= 0) break;
			fx.glow(s.x / PX, CHEST + rand(-0.3, 0.3), s.y / PX, { vx: s.vx * 60 / PX, vy: rand(-1, 2.5), vz: s.vy * 60 / PX, life: Math.max(0.12, (s.life || 20) / 60), size: 0.12 + (s.size || 2) * 0.05, size2: 0.02, color: new THREE.Color(s.color || '#ffffff'), drag: 1.5, grav: 3 });
		}
		for(const r of W.rings){
			if(this.seenFx.has(r)) continue; this.seenFx.add(r);
			fx.ring(r.x / PX, r.y / PX, Math.max(0.1, r.r / PX), Math.max(0.3, r.max / PX), Math.max(0.15, (r.life || 18) / 60), r.color || '#9fe6ff', r.fill ? 0.08 : CHEST * 0.8);
		}
	}

	drawLayer(){
		const S = this.layerSize, HALF = this.layerHalf, ctx = this.ctx, P = G.player;
		const view = HALF * 2 * PX, s = S / view;
		const cx = P.pos.x, cz = P.pos.z;
		ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S);
		ctx.setTransform(s, 0, 0, s, 0, 0);
		this.W.draw(ctx, cx * PX - view / 2, cz * PX - view / 2, view, view);
		this.layerTex.needsUpdate = true;
		this.layer.position.x = cx; this.layer.position.z = cz;
	}
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
