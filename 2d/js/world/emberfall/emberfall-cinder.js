/* Cinder Ridge (the K5–O6 block, east of EmberFall): shared pieces for its road files.
   The country burns gradually from west to east: farm villages and orchards just outside EmberFall's East Gate (K, L),
   the burn line and the half-destroyed town of Ashford (M), then ash fields, cooled lava, live lava, sulphur vents
   and the volcano's flanks (N, O), with CinderWatch on its ridge at N5 and the Volcano Observatory beyond the block
   at P4–Q4 (landmarks only: both are still entered from the world map). Easy country: few, weak foes.
   Heat (emberfall-cold.js) builds near lava and vents; shade, water, frost/water magic and the Cooling Draught
   bring it down. Ash and embers drift in the air over the burn (emberfall-life.js); lava is drawn by
   emberfall-fire.js; the volcano's ranges and massif by emberfall-mountains.js.

     C.items(k)                       the block's items and shops (called once, by every road; harmless twice)
     C.G(k, X)                        ground keys in road-local u: G([[u, y, 'l'?], ...]) with y as B-offsets
     C.stream(k, X, u, w, depth, o)   a stream in a dip at u..u+w: water you can wade (it cools you), reeds, an
                                      optional footbridge (o.bridge)
     C.lavaPool(k, X, u, w, depth, o) a dip filled with lava (burns at a touch), banks of basalt, an optional bridge
     C.vent(k, X, u, o)               a sulphur vent: a yellow-crusted crack puffing steam, hot to stand by
     C.charGrove(k, x0, x1, every, hmin, hmax, seed, o)   burnt trees: charred snags and stumps */
(function (global) {
	'use strict';
	const C = {};

	C.items = function (k) {
		const { ITEMS, SHOPS } = k;
		if (ITEMS.cool_draught) return;
		Object.assign(ITEMS, {
			cool_draught: { name: 'Cooling Draught', type: 'consumable', icon: '🧊', rarity: 'common', stats: {}, price: 20, desc: 'Mint, river-ice and something blue. Drunk when the heat gets too much.' },
			obsidian_shard: { name: 'Obsidian Shard', type: 'material', icon: '🖤', rarity: 'common', stats: {}, price: 16, desc: 'Volcanic glass, sharp enough to shave with. The miners sell it by the sack.' },
			sulphur: { name: 'Sulphur Crust', type: 'material', icon: '🟡', rarity: 'common', stats: {}, price: 10, desc: 'Yellow crust scraped from a vent. It smells exactly as bad as you think.' },
			ember_honey: { name: 'Ember Honey', type: 'consumable', icon: '🍯', rarity: 'uncommon', stats: { manaRegen: 1 }, price: 30, desc: 'Dark, smoky honey from the hives at the edge of the burn.' },
			char_amber: { name: 'Char Amber', type: 'gem', icon: '🟠', rarity: 'uncommon', stats: { magicPower: 2 }, price: 60, desc: 'Resin from the burnt forest, set hard by the heat. A spark lives in it.' },
			spring_salts: { name: 'Spring Salts', type: 'consumable', icon: '♨️', rarity: 'common', stats: {}, price: 18, desc: 'Crusted salts from the Steamhollow springs. A pinch in hot water and the cold lets go of you.' },
			temple_ember: { name: 'Temple Ember', type: 'gem', icon: '🕯️', rarity: 'rare', stats: { magicPower: 3, maxHealth: 20 }, price: 120, desc: 'A coal from the Ash Temple’s old altar. It has not gone out in a very long time.' },
			crater_heart: { name: 'Crater Heart', type: 'gem', icon: '❤️‍🔥', rarity: 'epic', stats: { magicPower: 5, manaRegen: 2 }, price: 260, desc: 'Glass from the lip of the high crater, with a slow light moving in it like a heartbeat.' },
			caldera_core: { name: 'Caldera Core', type: 'gem', icon: '🌋', rarity: 'epic', stats: { magicPower: 6, maxHealth: 30 }, price: 300, desc: 'A fist of rock from the floor of the great crater, still soft-hot at the centre. It pulls toward the ground like a lodestone.' },
			dragon_scale: { name: 'Old Dragon Scale', type: 'gem', icon: '🐉', rarity: 'rare', stats: { maxHealth: 40, manaRegen: 1 }, price: 150, desc: 'A scale as wide as a shield, grey with age, from the bones on the high ridge. Fire does not mark it.' },
			rime_heart: { name: 'Rime Heart', type: 'gem', icon: '💠', rarity: 'rare', stats: { magicPower: 3, manaRegen: 1 }, price: 120, desc: 'Blue ice from the top of the Icefall that does not melt in the hand.' },
			vent_glass: { name: 'Vent Glass', type: 'gem', icon: '🔥', rarity: 'rare', stats: { magicPower: 3, manaRegen: 1 }, price: 110, desc: 'Glass blown by the volcano itself, still warm, banded red and gold.' }
		});
		Object.assign(SHOPS, {
			eastfold: { title: 'Eastfold Market', stock: ['cool_draught', 'ember_rations', 'ember_herb', 'ember_potion_hp', 'ember_torch'] },
			ashford: { title: 'Ashford Salvage', stock: ['cool_draught', 'ember_wood', 'ember_stone', 'ember_bandage'] },
			miners: { title: 'The Glass-Cutters’ Store', stock: ['cool_draught', 'obsidian_shard', 'sulphur', 'ember_potion_hp'] },
			steamhollow: { title: 'The Steamhollow Bathhouse', stock: ['spring_salts', 'frost_draught', 'cool_draught', 'ember_potion_hp', 'ember_honey'] },
			sulphurcamp: { title: 'The Sulphur Camp Store', stock: ['cool_draught', 'sulphur', 'obsidian_shard', 'ember_bandage', 'ember_potion_hp'] },
			pyre: { title: 'The Pyre Circle’s Table', stock: ['char_amber', 'ember_ruby', 'cool_draught', 'ember_potion_mp'] }
		});
	};

	C.G = function (k, X) {
		const { E, B } = k;
		return (pts) => E.ground(pts.map(([u, y, m]) => m ? [X + u, B + y, m] : [X + u, B + y]));
	};

	/* a natural hollow from (xa, ya) to (xb, yb): banks that ease down into a rounded bed `bed` deep (world y), with a
	   little unevenness, instead of a square-walled trench. Fluids are drawn cut to this shape. */
	function bowl(E, xa, ya, xb, yb, bed, seed) {
		const pts = [], N = 18;
		for (let i = 0; i <= N; i++) {
			const s = i / N, x = xa + (xb - xa) * s;
			const rim = ya + (yb - ya) * s;
			const d = Math.pow(Math.sin(Math.PI * s), 0.7);
			const wob = (i > 0 && i < N) ? Math.sin(seed * 1.7 + i * 2.3) * 7 * d : 0;
			pts.push([Math.round(x), Math.round(rim + (bed - rim) * d + wob)]);
		}
		E.ground(pts);
	}
	C.bowl = bowl;

	C.stream = function (k, X, u, w, depth, o) {
		o = o || {};
		const { E, W, bush, plat, M } = k;
		const x0 = X + u, x1 = X + u + w;
		const yl = E.surf(x0 - 140), yr = E.surf(x1 + 140), bank = Math.min(yl, yr);
		const bed = Math.max(yl, yr) + depth;
		bowl(E, x0 - 140, yl, x1 + 140, yr, bed, u);
		E.material(x0 - 60, x1 + 60, M.dirt);
		const wy = Math.round(bank + depth * 0.45);
		W.water.push({ x0: x0 - 140, x1: x1 + 140, y: wy, bed: Math.round(bed), flow: o.flow || 1.2, hot: !!o.hot });
		if (o.hot) {
			// a hot spring: it warms you (the cold meter drains), and steam curls up off it
			k.warmth((x0 + x1) / 2, wy, Math.max(260, w * 0.8));
			C.steam(k, x0 - 60, x1 + 60, wy);
		}
		for (const [du, n] of [[-90, 'reeds0'], [w + 70, 'reeds1'], [w * 0.3, 'rock2']]) bush(n, x0 + du, 90 + (du % 30), { layer: du > 0 && du < w ? 'mid' : 'front' });
		if (o.bridge) {
			plat(x0 - 160, Math.round(bank - 4), w + 320, 24, { thin: true, oneway: true, art: 'planks' });
			W.structs.push({ kind: 'trestle', x0: x0 - 160, x1: x1 + 160, deck: Math.round(bank - 4), bottom: Math.round(bed) });
		}
	};

	C.lavaPool = function (k, X, u, w, depth, o) {
		o = o || {};
		const { E, M } = k;
		const x0 = X + u, x1 = X + u + w;
		const yl = E.surf(x0 - 120), yr = E.surf(x1 + 120), bank = Math.min(yl, yr);
		const bed = Math.max(yl, yr) + depth;
		bowl(E, x0 - 160, yl, x1 + 160, yr, bed, u);
		E.material(x0 - 200, x1 + 200, M.basalt);
		E.rockBody(x0 - 200, x1 + 200);
		const ly = Math.round(bank + depth * 0.55);
		const L = k.lava(x0 - 120, x1 + 120, ly, { flow: o.flow || 0, bridge: !!o.bridge, bridgeH: Math.round(ly - bank + 4) });
		k.heat(x0 - 500, x1 + 500, o.heat || 1.2, 300);
		return L;
	};

	/* steam curling up off warm water or wet ground from x0 to x1 (y: the surface), drawn over the scene, cheap */
	C.steam = function (k, x0, x1, y) {
		const { W } = k;
		W.structs.push({ x0: x0 - 100, x1: x1 + 100, draw(ctx, cam, t) {
			const a = Math.max(x0, cam.x - 100), b = Math.min(x1, cam.x + ctx.canvas.width + 100);
			if (b <= a) return;
			const sy = (typeof y === 'function' ? y() : y) - cam.y;
			ctx.save();
			for (let wx = Math.floor(a / 90) * 90; wx < b; wx += 90) {
				const h = Math.sin(wx * 12.9898) * 43758.5453, r0 = h - Math.floor(h);
				const u = (t * (0.18 + r0 * 0.12) + r0) % 1, r = 18 + u * 46;
				const cx = wx - cam.x + Math.sin(t * 0.7 + r0 * 9) * 14 + u * 24, cy = sy - 10 - u * 150;
				const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
				g.addColorStop(0, 'rgba(244,248,250,' + (0.34 * Math.sin(Math.PI * u)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(244,248,250,0)');
				ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
			}
			ctx.restore();
		} });
	};

	C.vent = function (k, X, u, o) {
		o = o || {};
		const { E, W, M } = k;
		const x = X + u;
		E.material(x - 70, x + 70, M.basalt);
		k.heat(x - 260, x + 260, o.heat || 1.4, 120);
		const y = () => E.surf(x);
		W.structs.push({ x0: x - 160, x1: x + 160, draw(ctx, cam, t) {
			const sx = x - cam.x, sy = y() - cam.y;
			if (sx < -200 || sx > ctx.canvas.width + 200) return;
			ctx.save();
			// a crack in the rock: a dark jagged slit sunk into the ground, its lips crusted with sulphur, glowing inside
			const sl = (E.surf(x + 40) - E.surf(x - 40)) / 80;
			ctx.save();
			ctx.translate(sx, sy + 2);
			ctx.rotate(Math.atan(sl));
			ctx.fillStyle = 'rgba(30,18,14,1)';
			ctx.beginPath();
			ctx.moveTo(-34, 0); ctx.lineTo(-20, 5); ctx.lineTo(-8, 3); ctx.lineTo(4, 7); ctx.lineTo(18, 4); ctx.lineTo(32, 0);
			ctx.lineTo(18, 1); ctx.lineTo(4, 3); ctx.lineTo(-8, 0); ctx.lineTo(-20, 2);
			ctx.closePath(); ctx.fill();
			ctx.fillStyle = 'rgba(255,120,30,' + (0.55 + 0.3 * Math.sin(t * 3 + x)).toFixed(3) + ')';
			ctx.fillRect(-14, 2, 26, 2);
			ctx.fillStyle = 'rgba(214,196,70,0.9)';
			for (const [dx, r] of [[-30, 4], [-22, 3], [-12, 5], [10, 4], [22, 5], [30, 3]]) { ctx.beginPath(); ctx.arc(dx, -1, r, Math.PI, 0); ctx.fill(); }
			ctx.restore();
			// steam, rising and spreading
			for (let i = 0; i < 7; i++) {
				const u2 = ((t * 0.35 + i / 7) % 1), r = 10 + u2 * 46;
				ctx.fillStyle = 'rgba(236,232,220,' + (0.32 * (1 - u2)).toFixed(3) + ')';
				ctx.beginPath(); ctx.arc(sx + Math.sin(t + i) * 10 + u2 * 30, sy - 10 - u2 * 220, r, 0, Math.PI * 2); ctx.fill();
			}
			ctx.restore();
		} });
	};

	C.charGrove = function (k, x0, x1, every, hmin, hmax, seed, o) {
		k.grove(x0, x1, every, ['dead0', 'dead1'], hmin, hmax, seed, Object.assign({ char: true }, o || {}));
		k.scatter(x0, x1, every * 1.6, ['stump0', 'log0', 'log1'], 50, 90, seed + 1, { char: true });
	};

	/* C.volcano(k, xa, ya, o): Cinder Ridge in the background — ONE chain per continuous stretch of road (a row, or a
	   single column road), anchored on the world x that lies due "behind" the cone, so walking along the stretch the
	   cone stays put in the sky and nothing pops in or out at the seams.
	     far layer (px 0.2):  the cone (dark rock, lava veins, glowing crater, smoke plume) and lesser peaks either side
	     near layer (px 0.38): low smoky ridges, so the foot of the far range is never bare sky
	   o = { reach (world px either side it shows), span (layer px of ridge either side), big (0..1, cone size), peak
	   (dx of the cone, layer px; 0 = straight behind xa) } */
	C.volcano = function (k, xa, ya, o) {
		o = o || {};
		const MT = global.EmberfallMountains;
		// anchored at the summits' height (not the road's), so the chain stays on the skyline wherever you stand below it
		ya = k.B - 4200;
		const big = o.big == null ? 0.8 : o.big;
		const p = o.peak || 0;
		const reach = o.reach || 40000;
		const span = o.span || reach * 0.25;
		const seed = 701 + Math.round(xa / 1000) % 97;
		const h = (i) => { const v = Math.sin((i + seed) * 12.9898) * 43758.5453; return v - Math.floor(v); };
		// o.cone === false: the chain without its cone (for a road that is ON the volcano)
		const far = o.cone === false ? [[p - 1700, 420, 1000, 900], [p + 1800, 460, 900, 1100]] : [[p, 980, 1300, 1300], [p - 1700, 520, 1000, 900], [p + 1800, 560, 900, 1100]];
		for (let d = 3400, i = 0; d < span; d += 1500 + h(i) * 900, i++) {
			far.push([p - d, 260 + h(i + 1) * 260, 900 + h(i + 2) * 500, 900 + h(i + 3) * 500]);
			far.push([p + d, 260 + h(i + 4) * 260, 900 + h(i + 5) * 500, 900 + h(i + 6) * 500]);
		}
		MT.range(k.W, { xa, ya, reach, px: 0.2, seed, haze: 0.12, h0: 0.46, hs: 0.24 + 0.16 * big, ws: 0.5,
			snow: false, lava: true, tone: [70, 54, 52], hazeCol: '170,110,80',
			peaks: far, plume: o.cone === false ? null : [p, 980], plumeK: 1 });
		const near = [];
		const nspan = span * 1.9;
		for (let d = -nspan, i = 0; d <= nspan; d += 1700 + h(i + 20) * 1000, i++) near.push([d, 240 + h(i + 30) * 200, 1000 + h(i + 40) * 400, 1000 + h(i + 50) * 400]);
		MT.range(k.W, { xa, ya, reach: o.nearReach || Math.min(reach, 30000), px: 0.38, seed: seed + 32, haze: 0.06, h0: 0.56, hs: 0.42, ws: 0.6,
			snow: false, lava: false, tone: [58, 46, 44], hazeCol: '150,90,64', peaks: near });
	};

	/* C.bones(k, xa, o): old dragon bones lying on the ground at world x `xa`, drawn behind the player.
	   o = { len (px, default 1600), dir (1 = head to the right), parts ('whole' | 'ribs' | 'skull'), s (scale), seed, sink }
	   'whole': a curved spine half sunk in the ground, ribs arching up out of it, a horned skull at the head end. */
	C.bones = function (k, xa, o) {
		o = o || {};
		const { E, W } = k;
		const len = o.len || 1600, dir = o.dir || 1, s = o.s || 1, parts = o.parts || 'whole', sink = o.sink == null ? 18 : o.sink;
		const seed = o.seed || Math.round(xa) % 997;
		const h = (i) => { const v = Math.sin((i + seed) * 78.233) * 43758.5453; return v - Math.floor(v); };
		const x0 = parts === 'skull' ? xa - 260 * s : xa, x1 = parts === 'skull' ? xa + 260 * s : xa + len;
		const gy = (x) => E.surf(x) + sink;
		const BONE = '#d9d0b8', DARK = '#7a6f5a', SHADE = '#b3a68a';
		// the spine: a low arch from the tail (t=0) to the neck (t=1)
		const sp = (tt) => { const xx = dir > 0 ? x0 + tt * len : x1 - tt * len; return [xx, gy(xx) - Math.sin(Math.PI * Math.min(1, tt * 1.1)) * 190 * s + 30 * s * tt]; };
		const W2 = W.backStructs = W.backStructs || [];
		W2.push({ x0: x0 - 500 * s, x1: x1 + 500 * s, draw(ctx, cam) {
			ctx.save();
			ctx.translate(-cam.x, -cam.y);
			ctx.lineCap = 'round'; ctx.lineJoin = 'round';
			const bone = (path, w) => { ctx.strokeStyle = DARK; ctx.lineWidth = w + 5 * s; path(); ctx.stroke(); ctx.strokeStyle = BONE; ctx.lineWidth = w; path(); ctx.stroke(); };
			if (parts === 'whole' || parts === 'ribs') {
				const n = parts === 'ribs' ? 5 : 11;
				// ribs: far side first (shaded), then near side
				for (const near of [0, 1]) {
					for (let i = 0; i < n; i++) {
						const tt = parts === 'ribs' ? 0.1 + i * 0.18 : 0.28 + i * 0.045;
						const [sx, sy] = parts === 'ribs' ? [x0 + tt * len, gy(x0 + tt * len) - 230 * s] : sp(tt);
						const lean = (near ? 1 : -0.6) * dir;
						const rh = (parts === 'ribs' ? 240 : 150 + Math.sin(Math.PI * (i / (n - 1))) * 140) * s;
						const broken = h(i + near * 31) < 0.25;
						const ex = sx + lean * rh * 0.55, ey = gy(sx + lean * rh * 0.55) + 6;
						const path = () => { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + lean * rh * 0.75, sy + rh * 0.25, broken ? sx + lean * rh * 0.62 : ex, broken ? sy + rh * 0.55 : ey); };
						if (near) bone(path, 15 * s); else { ctx.strokeStyle = SHADE; ctx.lineWidth = 13 * s; path(); ctx.stroke(); }
					}
				}
			}
			if (parts === 'whole') {
				// the spine and its vertebrae
				const spinePath = () => { ctx.beginPath(); for (let i = 0; i <= 30; i++) { const [px, py] = sp(i / 30); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } };
				bone(spinePath, 20 * s);
				ctx.fillStyle = BONE; ctx.strokeStyle = DARK; ctx.lineWidth = 3;
				for (let i = 1; i < 26; i++) {
					const tt = i / 26, [px, py] = sp(tt), r = (6 + 9 * Math.sin(Math.PI * tt)) * s;
					ctx.beginPath(); ctx.moveTo(px - r * 0.5, py); ctx.lineTo(px, py - r * 2.1); ctx.lineTo(px + r * 0.5, py); ctx.closePath(); ctx.fill(); ctx.stroke();
				}
			}
			if (parts === 'whole' || parts === 'skull') {
				// the skull: long jaw on the ground, a socket, two swept horns
				const [hx, hy0] = parts === 'skull' ? [xa, gy(xa) - 40 * s] : sp(1);
				const hy = Math.max(hy0, gy(hx + dir * 200 * s) - 120 * s);
				const d = dir;
				ctx.fillStyle = BONE; ctx.strokeStyle = DARK; ctx.lineWidth = 5 * s;
				ctx.beginPath();
				ctx.moveTo(hx - d * 30 * s, hy - 60 * s);
				ctx.quadraticCurveTo(hx + d * 90 * s, hy - 110 * s, hx + d * 200 * s, hy - 40 * s);
				ctx.lineTo(hx + d * 330 * s, hy + 10 * s);
				ctx.lineTo(hx + d * 320 * s, hy + 40 * s);
				ctx.lineTo(hx + d * 120 * s, hy + 70 * s);
				ctx.quadraticCurveTo(hx, hy + 70 * s, hx - d * 40 * s, hy + 20 * s);
				ctx.closePath(); ctx.fill(); ctx.stroke();
				// teeth along the jaw line
				ctx.fillStyle = BONE;
				for (let i = 0; i < 7; i++) { const tx = hx + d * (140 + i * 26) * s, ty = hy + (34 - i * 4) * s; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + d * 8 * s, ty + 22 * s); ctx.lineTo(tx + d * 16 * s, ty); ctx.fill(); ctx.stroke(); }
				// eye socket and nostril
				ctx.fillStyle = '#2a2420';
				ctx.beginPath(); ctx.ellipse(hx + d * 95 * s, hy - 45 * s, 30 * s, 20 * s, d * 0.2, 0, Math.PI * 2); ctx.fill();
				ctx.beginPath(); ctx.ellipse(hx + d * 285 * s, hy - 2 * s, 12 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
				// horns
				for (const [ox, w2, k2] of [[-10, 18, 1], [20, 14, 0.8]]) {
					const path = () => { ctx.beginPath(); ctx.moveTo(hx + d * ox * s, hy - 70 * s); ctx.quadraticCurveTo(hx - d * 120 * s * k2, hy - 190 * s * k2, hx - d * 230 * s * k2, hy - 150 * s * k2); };
					bone(path, w2 * s);
				}
			}
			ctx.restore();
		} });
	};

	global.EmberfallCinder = C;
})(typeof window !== 'undefined' ? window : globalThis);
