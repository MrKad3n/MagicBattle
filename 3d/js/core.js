// Shared state and helpers for the 3D game.
// The rune-magic engine (window.MagicEngine, shared with the 2D game) simulates on a flat plane.
// Here that plane is the ground: engine (x, y) px  →  world (x / PX, height, y / PX).
import * as THREE from 'three';

export const ME = window.MagicEngine;
export const PX = 30;                 // engine pixels per world unit (the 2D wizard is ~48 px tall ≈ 1.6 units)
export const CHEST = 1.15;            // the height spells travel at by default
export const ARENA_R = 44;            // playable radius of the sandbox arena

export const G = {
	scene: null, camera: null, renderer: null, composer: null,
	time: 0, dt: 0, frame: 0, timeScale: 1, hitstop: 0,
	player: null, enemies: [], shots: [], hazards: [], pillars: [],
	magic: null, fx: null, ui: null, input: null,
	opts: { infiniteMana: true, god: false, passive: false, hpMode: 1, tier: 0, count: 1 },
	aim: new THREE.Vector3(), aimEnemy: null,
	camYaw: 0.6, camPitch: 0.62, camDist: 15, shake: 0,
};

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export function damp(a, b, lambda, dt){ return lerp(a, b, 1 - Math.exp(-lambda * dt)); }
export function angDiff(a, b){ let d = (b - a) % TAU; if(d > Math.PI) d -= TAU; if(d < -Math.PI) d += TAU; return d; }
export function dampAngle(a, b, lambda, dt){ return a + angDiff(a, b) * (1 - Math.exp(-lambda * dt)); }
export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function col(hex){ return new THREE.Color(hex); }
const _c = new THREE.Color();
export function hexToRgb(hex, out){ _c.set(hex); out = out || {}; out.r = _c.r; out.g = _c.g; out.b = _c.b; return out; }
export function asset(rel){ return new URL('../assets/' + rel, import.meta.url).href; }

const loader = new THREE.TextureLoader();
const texCache = {};
export function tex(name, repeat){
	const key = name + '|' + (repeat || 1);
	if(texCache[key]) return texCache[key];
	const t = loader.load(asset('tex/' + name));
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	if(repeat) t.repeat.set(repeat, repeat);
	t.anisotropy = 8;
	return texCache[key] = t;
}

/* The engine sees every creature as a flat box { x, y, w, h } in px (top-left corner).
   Plane2D wraps anything with a .pos (THREE.Vector3) and a .radius so the engine can read and move it. */
export class Plane2D {
	constructor(actor){ this.a = actor; this.vx = 0; this.vy = 0; this.dots = []; }
	get w(){ return this.a.radius * 2 * PX; }
	get h(){ return this.a.radius * 2 * PX; }
	get x(){ return this.a.pos.x * PX - this.a.radius * PX; }
	set x(v){ this.a.pos.x = (v + this.a.radius * PX) / PX; }
	get y(){ return this.a.pos.z * PX - this.a.radius * PX; }
	set y(v){ this.a.pos.z = (v + this.a.radius * PX) / PX; }
	get hp(){ return this.a.hp; } set hp(v){ this.a.hp = v; }
	get maxHp(){ return this.a.maxHp; }
	get dead(){ return !!this.a.dead; }
	get isPlayer(){ return !!this.a.isPlayer; }
	get onGround(){ return this.a.pos.y <= 0.02; }
	get slowTimer(){ return this.a.slowT * 60; } set slowTimer(v){ this.a.slowT = v / 60; }
	get stunTimer(){ return this.a.stunT * 60; } set stunTimer(v){ this.a.stunT = v / 60; }
}

/* keep a point inside the arena and out of the pillars; returns true if it was pushed */
export function collideWorld(pos, radius){
	let hit = false;
	const d = Math.hypot(pos.x, pos.z), lim = ARENA_R - radius;
	if(d > lim){ pos.x *= lim / d; pos.z *= lim / d; hit = true; }
	for(const p of G.pillars){
		if(p.broken) continue;
		const dx = pos.x - p.x, dz = pos.z - p.z, dd = Math.hypot(dx, dz), min = p.r + radius;
		if(dd < min && dd > 1e-4){ pos.x = p.x + dx / dd * min; pos.z = p.z + dz / dd * min; hit = true; }
	}
	return hit;
}
export function solidAt(x, z){
	if(Math.hypot(x, z) > ARENA_R + 0.5) return true;
	for(const p of G.pillars){ if(!p.broken && Math.hypot(x - p.x, z - p.z) < p.r) return true; }
	return false;
}
