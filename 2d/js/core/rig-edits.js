/* =============================================================
   rig-edits.js — the shared reader for hand-made rig edits (window.RigEdits).

   The Rig Editor (pages/rig-editor.html, opened from Settings) lets the owner place a rig's parts and pose it by
   hand. Its "code" is the object stored in window.RIG_EDITS, which lives in js/data/rig-edits.js. Every rig that
   the editor can change reads its edits through this file:

     RIG_EDITS = {
       version: 1,
       <rigId>: {                         player | seraphel | deepRoot | inferno
         parts: { <partId>: { dx, dy, rot, sx, sy, alpha, hide } },     placement of one part, added on top of where the rig puts it
         poses: { <stateId>: [ { t, p: { <param>: value } }, … ] }, keyframes for one state, t from 0 to 1
         skel:  { <key>: value }                                  a few skeleton numbers (joint offsets, bone lengths)
       }
     }

   A state with keyframes uses them instead of the pose the game code works out for that state; a state without any
   is untouched. docs/rig-editor.md says how each rig uses them.
   ============================================================= */
(function(global){
	'use strict';
	function all(){ return global.RIG_EDITS || (global.RIG_EDITS = { version: 1 }); }
	function get(rig){ return all()[rig] || null; }
	/* a part's edit, or null when it has none (so the hot path is one lookup) */
	function part(rig, name){
		const r = get(rig); if(!r || !r.parts) return null;
		const e = r.parts[name]; if(!e) return null;
		return e;
	}
	function lerp(a, b, t){ return a + (b - a) * t; }
	/* the keyframes of a state sampled at u (0..1). Returns a fresh object of parameters, or null when the state has no keyframes. */
	function sample(rig, state, u){
		const r = get(rig); if(!r || !r.poses) return null;
		const k = r.poses[state]; if(!k || !k.length) return null;
		return sampleKeys(k, u);
	}
	function sampleKeys(k, u){
		if(k.length === 1 || u <= k[0].t) return Object.assign({}, k[0].p);
		const last = k[k.length - 1];
		if(u >= last.t) return Object.assign({}, last.p);
		let i = 0; while(i < k.length - 2 && u > k[i + 1].t) i++;
		const a = k[i], b = k[i + 1], f = (u - a.t) / Math.max(1e-6, b.t - a.t), o = {};
		for(const key in a.p) o[key] = b.p[key] == null ? a.p[key] : lerp(a.p[key], b.p[key], f);
		for(const key in b.p) if(o[key] == null) o[key] = b.p[key];
		return o;
	}
	function skel(rig, key, def){
		const r = get(rig); if(!r || !r.skel || r.skel[key] == null) return def;
		return r.skel[key];
	}
	/* draw a sprite through a part's edit: shift (dx, dy), turn, scale. fn draws the part at the origin. */
	function withPart(g, rig, name, fn){
		const e = part(rig, name);
		if(!e){ fn(); return; }
		if(e.hide) return;
		g.save();
		if(e.dx || e.dy) g.translate(e.dx || 0, e.dy || 0);
		if(e.rot) g.rotate(e.rot);
		if(e.sx != null || e.sy != null) g.scale(e.sx == null ? 1 : e.sx, e.sy == null ? 1 : e.sy); if(e.alpha != null) g.globalAlpha *= e.alpha;
		fn();
		g.restore();
	}
		/* Animated part edits: a pose can carry 'pt.<part>.<prop>' numbers (prop: dx dy rot sx sy alpha). They are added on top of the part's
	   fixed edit while that pose is on screen, so any part can move, turn, scale or fade as part of an animation. */
	function ptDef(k){ return /\.(sx|sy|alpha)$/.test(k) ? 1 : 0; }
	function isPt(k){ return k.charCodeAt(0) === 112 && k.indexOf('pt.') === 0; }
	function ptApply(g, P, name){
		if(!P) return true;
		const b = 'pt.' + name + '.';
		const dx = P[b + 'dx'], dy = P[b + 'dy'], rot = P[b + 'rot'], sx = P[b + 'sx'], sy = P[b + 'sy'], al = P[b + 'alpha'];
		if(dx || dy) g.translate(dx || 0, dy || 0);
		if(rot) g.rotate(rot);
		if((sx != null && sx !== 1) || (sy != null && sy !== 1)) g.scale(sx == null ? 1 : sx, sy == null ? 1 : sy);
		if(al != null && al !== 1) g.globalAlpha *= al < 0 ? 0 : al;
		return true;
	}
	/* two poses blended over every number either has; a number one lacks counts as its default */
	function lerpPose(a, b, t){
		const o = {}; a = a || {}; b = b || {};
		for(const k in a){ const bv = b[k] == null ? (isPt(k) ? ptDef(k) : 0) : b[k]; o[k] = a[k] + (bv - a[k]) * t; }
		for(const k in b) if(o[k] == null){ const av = isPt(k) ? ptDef(k) : 0; o[k] = av + (b[k] - av) * t; }
		return o;
	}
	global.RigEdits = { all, get, part, sample, sampleKeys, skel, withPart, lerp, ptDef, isPt, ptApply, lerpPose };
})(typeof window !== 'undefined' ? window : globalThis);
