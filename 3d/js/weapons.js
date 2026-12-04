// 3D models for the 2D game's eleven melee weapons (the attack data itself comes from 2d/js/combat/melee-weapons.js).
// Every weapon is built along +Y from the grip at the origin; `len` is the distance from the grip to the tip.
import * as THREE from 'three';

import { G } from './core.js';
const env = (m) => { m.envMap = G.envMap || null; m.envMapIntensity = 0.55; return m; };
const steel = () => env(new THREE.MeshStandardMaterial({ color: 0xe6edf7, metalness: 0.8, roughness: 0.3 }));
const dark = () => env(new THREE.MeshStandardMaterial({ color: 0x4a5262, metalness: 0.8, roughness: 0.4 }));
const gold = () => env(new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.85, roughness: 0.3, emissive: 0x2a1c04 }));
const wood = () => new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.8 });
const leather = () => new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9 });
const glow = (c, k) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k || 2.4, roughness: 0.3 });

function M(geo, mat, x, y, z){ const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; }

/* a flat double-edged blade: width w, length l, thickness t, with a pointed tip */
function bladeGeo(w, l, t, tip){
	const s = new THREE.Shape();
	tip = tip || w * 1.6;
	s.moveTo(-w / 2, 0); s.lineTo(-w / 2, l - tip); s.lineTo(0, l); s.lineTo(w / 2, l - tip); s.lineTo(w / 2, 0); s.closePath();
	const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * 0.9, bevelSize: w * 0.22, bevelSegments: 1 });
	g.translate(0, 0, -t / 2);
	return g;
}
function crescentGeo(r, w, t, a0, a1){
	const s = new THREE.Shape(), n = 16;
	for(let i = 0; i <= n; i++){ const a = a0 + (a1 - a0) * i / n; const p = [Math.cos(a) * r, Math.sin(a) * r]; if(i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); }
	for(let i = n; i >= 0; i--){ const a = a0 + (a1 - a0) * i / n, k = Math.sin(Math.PI * i / n), rr = r - w * (0.25 + 0.75 * k); s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
	const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t, bevelSize: 0.012, bevelSegments: 1 });
	g.translate(0, 0, -t / 2);
	return g;
}
function shaft(len, r, mat){ return M(new THREE.CylinderGeometry(r, r, len, 8), mat, 0, len / 2, 0); }

export function buildWeapon(style){
	const g = new THREE.Group(), off = new THREE.Group();
	let len = 1, hasOff = false;
	switch(style){
		case 'sword': {
			g.add(M(bladeGeo(0.085, 0.95, 0.012), steel(), 0, 0.1, 0));
			g.add(M(new THREE.BoxGeometry(0.3, 0.045, 0.06), gold(), 0, 0.09, 0));
			g.add(M(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 8), leather(), 0, -0.02, 0));
			g.add(M(new THREE.SphereGeometry(0.04, 10, 8), gold(), 0, -0.13, 0));
			len = 1.05; break;
		}
		case 'greatsword': {
			g.add(M(bladeGeo(0.17, 1.55, 0.02, 0.3), steel(), 0, 0.16, 0));
			g.add(M(new THREE.BoxGeometry(0.5, 0.07, 0.09), dark(), 0, 0.14, 0));
			g.add(M(new THREE.CylinderGeometry(0.03, 0.034, 0.42, 8), leather(), 0, -0.08, 0));
			g.add(M(new THREE.OctahedronGeometry(0.06), gold(), 0, -0.32, 0));
			len = 1.72; break;
		}
		case 'daggers': {
			const mk = (grp) => { grp.add(M(bladeGeo(0.06, 0.42, 0.01), steel(), 0, 0.06, 0)); grp.add(M(new THREE.BoxGeometry(0.15, 0.03, 0.04), dark(), 0, 0.05, 0)); grp.add(M(new THREE.CylinderGeometry(0.02, 0.022, 0.13, 8), leather(), 0, -0.02, 0)); };
			mk(g); mk(off); hasOff = true; len = 0.5; break;
		}
		case 'spear': {
			g.add(shaft(1.9, 0.022, wood())); g.children[0].position.y = 0.55;
			g.add(M(bladeGeo(0.11, 0.36, 0.016, 0.24), steel(), 0, 1.5, 0));
			g.add(M(new THREE.CylinderGeometry(0.035, 0.03, 0.07, 8), gold(), 0, 1.48, 0));
			g.add(M(new THREE.ConeGeometry(0.03, 0.1, 8), steel(), 0, -0.45, 0)); g.children[3].rotation.x = Math.PI;
			len = 1.86; break;
		}
		case 'glaive': {
			g.add(shaft(1.8, 0.024, wood())); g.children[0].position.y = 0.5;
			const b = M(crescentGeo(0.5, 0.2, 0.014, -0.5, 1.5), steel(), -0.42, 1.36, 0); g.add(b);
			g.add(M(new THREE.CylinderGeometry(0.04, 0.034, 0.1, 8), gold(), 0, 1.38, 0));
			len = 1.9; break;
		}
		case 'scythe': {
			g.add(shaft(1.8, 0.026, dark())); g.children[0].position.y = 0.5;
			const b = M(crescentGeo(0.72, 0.17, 0.014, 0.5, 2.3), steel(), 0.42, 0.78, 0); g.add(b);
			g.add(M(new THREE.SphereGeometry(0.05, 8, 8), gold(), 0, 1.4, 0));
			len = 1.75; break;
		}
		case 'hammer': {
			g.add(shaft(1.25, 0.03, wood())); g.children[0].position.y = 0.42;
			g.add(M(new THREE.BoxGeometry(0.5, 0.3, 0.3), dark(), 0, 1.1, 0));
			g.add(M(new THREE.BoxGeometry(0.08, 0.34, 0.34), gold(), 0.25, 1.1, 0)); g.add(M(new THREE.BoxGeometry(0.08, 0.34, 0.34), gold(), -0.25, 1.1, 0));
			len = 1.3; break;
		}
		case 'staff': {
			g.add(shaft(1.5, 0.026, wood())); g.children[0].position.y = 0.45;
			for(let i = 0; i < 3; i++){ const c = M(new THREE.TorusGeometry(0.075, 0.014, 6, 12, 4.2), gold(), 0, 1.27, 0); c.rotation.set(Math.PI / 2, 0, i * 2.1); g.add(c); }
			const orb = M(new THREE.SphereGeometry(0.085, 16, 12), glow(0x3fb8ff, 3.2), 0, 1.32, 0); orb.castShadow = false; g.add(orb);
			const L = new THREE.PointLight(0x4fc0ff, 3, 5, 2); L.position.y = 1.32; g.add(L);
			len = 1.45; break;
		}
		case 'gauntlets': {
			const mk = (grp) => { grp.add(M(new THREE.SphereGeometry(0.1, 10, 8), gold(), 0, 0.02, 0)); grp.add(M(new THREE.CylinderGeometry(0.085, 0.07, 0.16, 8), dark(), 0, -0.1, 0)); };
			mk(g); mk(off); hasOff = true; len = 0.3; break;
		}
		case 'whip': {
			g.add(M(new THREE.CylinderGeometry(0.026, 0.03, 0.24, 8), leather(), 0, 0, 0));
			for(let i = 0; i < 22; i++){ const k = i / 21; g.add(M(new THREE.SphereGeometry(0.028 - k * 0.016, 6, 5), leather(), Math.sin(k * 5) * 0.08, 0.14 + k * 2.1, Math.cos(k * 4) * 0.05)); }
			len = 2.3; break;
		}
		case 'chain': {
			g.add(M(new THREE.CylinderGeometry(0.024, 0.026, 0.2, 8), leather(), 0, 0, 0));
			for(let i = 0; i < 14; i++){ const c = M(new THREE.TorusGeometry(0.04, 0.011, 5, 8), dark(), 0, 0.14 + i * 0.1, 0); c.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(c); }
			g.add(M(bladeGeo(0.12, 0.5, 0.014, 0.2), steel(), 0, 1.55, 0));
			len = 2.05; break;
		}
		default: return buildWeapon('sword');
	}
	return { group: g, off: hasOff ? off : null, len };
}
