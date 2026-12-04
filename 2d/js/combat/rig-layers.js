/*
 * RIG LAYERS — the wizard's look as a stack of painted layers per body slot.
 * ---------------------------------------------------------------------------
 * The skeleton (player-rig.js) has fixed SLOTS. Each slot draws a stack:
 *
 *     under layers   (e.g. a cape's lining behind the torso)
 *     base part      (the wizard's own art, images/melee/body2.png)
 *     over layers    (e.g. a pauldron on the upper arm, a glove on the hand)
 *
 * An equipment item's look is a LAYER SET: one image with parts keyed by slot.
 * Each part says how it combines with what is already in that slot:
 *
 *     mode 'over'     drawn on top of the slot (the base stays visible under it)
 *     mode 'replace'  removes the base and every earlier layer of that slot
 *     mode 'under'    drawn beneath the slot's base
 *
 * A layer set may also `hide` slots outright (a full helm hides the hat).
 * Later sets (higher z) draw above earlier ones. See docs/rig-layers.md.
 *
 * Part geometry (pixels of the part's image):
 *     sx, sy, sw, sh   where the part is on its image
 *     ax, ay           the pivot: the joint the part hangs from
 *     bx, by           LIMBS only: the far joint; the part is stretched so the
 *                      pivot→far-joint line spans the bone exactly
 *     u                pixels per rig unit (the drawn size); default = the image's u
 *     tint             true = recoloured with the player's cloth colour
 * Extra anchors a slot can carry: torso.sock (the shoulder socket), head.crown
 * (where the hat sits).
 */
(function(root){
	'use strict';

	/* the slots, and how each is drawn: 'limb' parts stretch between two joints,
	   'rigid' parts hang from one pivot. 'cape' has no base part: it is free for items. */
	const SLOTS = {
		cape:'rigid', head:'rigid', hat:'rigid', torso:'rigid', skirt:'rigid',
		upperArm:'limb', foreArm:'limb', hand:'rigid', fist:'rigid',
		// the far arm: its own art (inner side, in shadow, no shoulder cap); empty → the near arm's parts are shaded instead
		upperArmB:'limb', foreArmB:'limb', handB:'rigid', fistB:'rigid',
		thigh:'limb', shin:'limb', boot:'rigid'
	};

	/* All art: Leonardo Nano Banana 2.1, keyed with tools/rig-keyer (every part one whole painted piece, nothing cut).
	   u = px per rig unit; 16.5 on the first sheet. */
	const U = 16.5;
	const BODY  = 'images/melee/body2.png?v=1';          // the apprentice: head, hat, robe, hands, trousers, boots
	const FAR   = 'images/melee/body2-far.png?v=1';      // the far arm in the robe, and the far hands
	const UNDER = 'images/melee/body2-under.png?v=1';    // the plain under-clothes (shirt, under-sleeves, low shoe)
	const GEAR  = 'images/melee/gear/armour1.png?v=1';   // Emberglass Hood, Pilgrim's Robe, Stridewind Boots, Skyhook Greaves

	/* The apprentice's own clothes. They are also the REFERENCE SHAPES: an item part that leaves out its pivots
	   gets them from the same slot here, scaled to its own size (see fit()). */
	const APPRENTICE = {
		head:     { src:BODY, sx:6,    sy:6, sw:228, sh:240, ax:112, ay:226, u:18, crown:[108, 70] },
		hat:      { src:BODY, sx:240,  sy:6, sw:321, sh:210, ax:150, ay:150, u:18.5, tint:true },
		torso:    { src:BODY, sx:567,  sy:6, sw:160, sh:256, ax:82,  ay:26,  sock:[50, 106], sockB:[92, 100], waist:[80, 226], tint:true },
		skirt:    { src:BODY, sx:733,  sy:6, sw:236, sh:230, ax:116, ay:20,  tint:true },
		upperArm: { src:BODY, sx:975,  sy:6, sw:89,  sh:190, ax:45,  ay:36,  bx:47,  by:160, tint:true },
		foreArm:  { src:BODY, sx:1070, sy:6, sw:92,  sh:252, ax:51,  ay:30,  bx:63,  by:232, tint:true },
		hand:     { src:BODY, sx:1168, sy:6, sw:81,  sh:124, ax:28,  ay:12 },
		fist:     { src:BODY, sx:1255, sy:6, sw:83,  sh:97,  ax:38,  ay:42 },
		// the far arm (inner side, painted in shadow, no shoulder cap — the shoulder hides behind the torso)
		upperArmB:{ src:FAR, sx:6,   sy:6, sw:105, sh:290, ax:50, ay:40, bx:64, by:262, tint:true },
		foreArmB: { src:FAR, sx:117, sy:6, sw:106, sh:286, ax:50, ay:40, bx:70, by:262, tint:true },
		fistB:    { src:FAR, sx:229, sy:6, sw:124, sh:146, ax:56, ay:58, u:23 },
		handB:    { src:FAR, sx:359, sy:6, sw:120, sh:186, ax:44, ay:16, u:23 },
		thigh:    { src:BODY, sx:1344, sy:6, sw:100, sh:234, ax:50,  ay:30,  bx:48,  by:210 },
		shin:     { src:BODY, sx:1450, sy:6, sw:95,  sh:304, ax:48,  ay:30,  bx:48,  by:285 },
		boot:     { src:BODY, sx:1551, sy:6, sw:164, sh:222, ax:52,  ay:91 }
	};
	const R = (k, extra) => Object.assign({}, APPRENTICE[k], extra || {});

	/* The body under every item: head and hair, the plain under-clothes, hands, trousers, low shoes.
	   No hat, no robe skirt: those come from items. */
	const BASE = {
		id: 'base', src: UNDER, u: U, z: 0,
		parts: {
			head: R('head'), hand: R('hand'), fist: R('fist'), handB: R('handB'), fistB: R('fistB'), thigh: R('thigh'), shin: R('shin'),
			torso:    { sx:6,   sy:6, sw:172, sh:247, ax:90, ay:20, u:17.5, ys:1.42, sock:[32, 95], sockB:[85, 100], waist:[95, 232] },
			upperArm: { sx:184, sy:6, sw:59,  sh:139 },
			foreArm:  { sx:249, sy:6, sw:59,  sh:170 },
			upperArmB:{ sx:314, sy:6, sw:59,  sh:140 },
			foreArmB: { sx:379, sy:6, sw:61,  sh:183 },
			// a low shoe: its top is below the ankle joint, so the trouser leg reaches down into it (shinExt units)
			boot:     { sx:446, sy:6, sw:100, sh:70, ax:34, ay:-22, u:12.5, shinExt:2.6 }
		}
	};

	/* The apprentice's clothes and the first items. 'replace' takes the slot from the under-clothes. */
	const RP = (k) => R(k, { mode:'replace' });
	const ITEM_LOOKS = {
		apprentice_hat:   { z:10, parts: { hat: RP('hat') } },
		apprentice_robe:  { z:10, parts: { torso: RP('torso'), skirt: RP('skirt'), upperArm: RP('upperArm'), foreArm: RP('foreArm'), upperArmB: RP('upperArmB'), foreArmB: RP('foreArmB') } },
		apprentice_boots: { z:10, parts: { boot: RP('boot') } },
		// the hood's face opening is keyed out (painted chroma green), so the face shows through it
		emberglass_hood:  { z:10, src: 'images/melee/gear/emberglass-hood.png?v=1', parts: { hat: { sx:6, sy:6, sw:186, sh:235, ax:76, ay:40, u:15, mode:'replace' } } },
		pilgrims_robe:    { z:10, src: GEAR, parts: {
			torso:    { sx:140, sy:6, sw:108, sh:192, ax:55, ay:12, u:11, sock:[25, 62], sockB:[55, 65], waist:[60, 145], mode:'replace' },
			skirt:    { sx:254, sy:6, sw:154, sh:212, mode:'replace' },
			upperArm: { sx:414, sy:6, sw:53,  sh:167, mode:'replace' },
			foreArm:  { sx:473, sy:6, sw:68,  sh:158, mode:'replace' },
			upperArmB:{ sx:547, sy:6, sw:58,  sh:173, mode:'replace' },
			foreArmB: { sx:611, sy:6, sw:71,  sh:165, mode:'replace' } } },
		stridewind_boots: { z:10, src: GEAR, parts: { boot: { sx:688, sy:6, sw:118, sh:163, ax:45, ay:69, u:11.9, mode:'replace' } } },
		// one dark-blue armoured boot with glowing seams (the ghost trail is the ability's idea, not painted into the part)
		afterimage_greaves: { z:10, src: 'images/melee/gear/afterimage-greave.png?v=1', parts: { boot: { sx:6, sy:6, sw:145, sh:250, ax:68, ay:129, u:16, mode:'replace' } } },
		skyhook_greaves:  { z:10, src: GEAR, parts: { boot: { sx:812, sy:6, sw:120, sh:179, ax:58, ay:81, u:12.1, mode:'replace' } } },
		// a thin gold crown over the hair (replaces the hat) and a long dark cloak that hangs behind from the neck
		crown_of_convergence: { z:10, src: 'images/melee/gear/crown-cloak.png?v=2', parts: { hat: { sx:6, sy:6, sw:187, sh:120, ax:93, ay:58, u:19, mode:'replace' } } },
		cloak_of_the_unseen: { z:10, src: 'images/melee/gear/crown-cloak.png?v=2', parts: { cape: { sx:199, sy:6, sw:263, sh:400, ax:150, ay:14, u:12 } } }
	};

	/* An item part that leaves out its pivots / anchors / size takes them from the apprentice's part of
	   the same slot, scaled by the part's own width and height (the art was painted to fit that body). */
	function fit(name, p){
		const r = APPRENTICE[name];
		if(!r || r === p) return p;
		const q = Object.assign({}, p), kx = p.sw / r.sw, ky = p.sh / r.sh;
		for(const k of ['ax', 'bx']) if(q[k] == null && r[k] != null) q[k] = r[k] * kx;
		for(const k of ['ay', 'by']) if(q[k] == null && r[k] != null) q[k] = r[k] * ky;
		for(const k of ['crown', 'sock', 'sockB', 'waist']) if(q[k] == null && r[k]) q[k] = [r[k][0] * kx, r[k][1] * ky];
		if(q.u == null) q.u = (r.u || U) * kx;
		return q;
	}

	/* ---------------------------------------------------------- images */
	const IMG = {};
	function image(src){
		let e = IMG[src];
		if(e) return e;
		e = IMG[src] = { img: null, ready: false, failed: false };
		if(typeof Image === 'undefined') return e;
		const im = new Image();
		im.onload = () => { e.img = im; e.ready = true; };
		im.onerror = () => { e.failed = true; };
		im.src = src;
		return e;
	}

	/* ---------------------------------------------------------- registry
	   Item looks by id. Items name theirs in their def: { visual: 'iron-helm' } or an inline layer set. */
	const LOOKS = {};
	function define(id, set){ set.id = id; LOOKS[id] = set; if(set.src) image(set.src); return set; }
	function look(ref){ return !ref ? null : (typeof ref === 'string' ? LOOKS[ref] || null : ref); }

	/* ---------------------------------------------------------- resolving an outfit
	   outfit = list of layer sets (or ids). Returns { slot: [entry, …] } bottom to top, cached by key. */
	const CACHE = {};
	function entry(set, name, p, mode){
		// a part may live on its own image (p.src), e.g. the far arm
		// far-arm slots take the Rig Editor's back-part edits (upperArmB → 'upperArm' drawn dark → 'upperArmB')
		const edit = /B$/.test(name) && SLOTS[name.slice(0, -1)] ? name.slice(0, -1) : name;
		p = fit(name, p);
		return { key: set.id + ':' + name, set, name, edit, far: edit !== name, p, mode, img: image(p.src || set.src), u: p.u || set.u || U };
	}
	function resolve(outfit){
		const sets = [BASE].concat((outfit || []).map(look).filter(Boolean));
		const key = sets.map(s => s.id).join('|');
		if(CACHE[key]) return CACHE[key];
		sets.sort((a, b) => (a.z || 0) - (b.z || 0));
		const st = {};
		for(const s in SLOTS) st[s] = [];
		for(const set of sets){
			for(const h of (set.hide || [])) if(st[h]) st[h] = [];
			for(const name in set.parts){
				if(!st[name]) continue;
				const p = set.parts[name];
				const mode = set === BASE ? 'base' : (p.mode || 'over');
				const e = entry(set, name, p, mode);
				if(mode === 'replace') st[name] = st[name].filter(x => x.mode === 'under').concat([e]);
				else if(mode === 'under'){
					const i = st[name].findIndex(x => x.mode !== 'under');
					st[name].splice(i < 0 ? st[name].length : i, 0, e);
				}
				else st[name].push(e);
			}
		}
		// anchors come from whatever now fills the slot (a replacing helm can move the crown)
		const anchor = (slot, k) => { const l = st[slot]; for(let i = l.length - 1; i >= 0; i--) if(l[i].p[k]) return l[i]; return null; };
		st._crown = anchor('head', 'crown');
		st._sock = anchor('torso', 'sock');
		st._sockB = anchor('torso', 'sockB');
		CACHE[key] = st;
		return st;
	}

	/* the player's worn looks, read from the item system: an item def's `visual` (a look id or an inline layer set).
	   `equipment` defaults to the live save (Items.equipmentNow). */
	function outfitFromEquipment(equipment){
		const I = root.Items;
		if(!I || !I.def) return [];
		const eq = equipment || (I.equipmentNow ? I.equipmentNow() : null);
		if(!eq) return [];
		const out = [];
		for(const slot in eq){
			const inst = eq[slot]; if(!inst || !inst.itemId) continue;
			const d = I.def(inst.itemId);
			const v = d && look(d.visual);
			if(v) out.push(v);
		}
		return out;
	}

	for(const id in ITEM_LOOKS) define(id, ITEM_LOOKS[id]);
	function ready(){ return image(UNDER).ready && image(BODY).ready && image(FAR).ready; }
	image(UNDER); image(BODY); image(FAR); image(GEAR);

	root.RigLayers = { SLOTS, BASE, U, define, look, resolve, image, ready, outfitFromEquipment, LOOKS };
})(typeof window !== 'undefined' ? window : globalThis);
