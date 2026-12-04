/* EmberFall's northern frontier, laid out in the same world as the Western Approach and the King's North Road. Each
   grid road is ~22000 px long. Roads on the same grid column are laid end to end and run straight into each other
   with no transition (like the Western Approach into the city at J6); only turns onto a road in another direction
   use a fingerpost (press L).

     the J column, walking right = north
       J6–J5  The King's North Road     144000 – 166000   (emberfall-layout-north.js)
       J5–J4  The Northwatch Pass       166000 – 188000   (emberfall-layout-northpass.js)
       J4–J3  The Shattered Stair      188000 – 210000   (emberfall-layout-shatteredstair.js)
       J3–J2  The Rimefang Col         210000 – 232000   (emberfall-layout-rimefang.js)       MOUNTAIN CROSSING
       J2–J1  The Lights' Edge         232000 – 254000   (emberfall-layout-lightsedge.js)
     the I column, walking right = north
       I6–I5  The Upper Millstream     256000 – 278000   (emberfall-layout-millstream.js)
       I5–I4  The Pineward Rise        278000 – 300000   (emberfall-layout-pineward.js)
       I4–I3  The Hollowpine Ascent    300000 – 322000   (emberfall-layout-hollowpine.js)
       I3–I2  The Frostmere Wall       322000 – 344000   (emberfall-layout-frostwall.js)      MOUNTAIN CROSSING
       I2–I1  The Aurora Drift         344000 – 366000   (emberfall-layout-auroradrift.js)
     the rows, walking right = east
       I5–J5  The Kingsline Causeway   368000 – 390000   (emberfall-layout-causeway.js)
       I4–J4  The Highland Traverse    940000 – 962000   (emberfall-layout-traverse.js; moved so row 4 runs on from it)
       I3–J3  The Range Foot           416000 – 438000   (emberfall-layout-rangefoot.js)
       I2–J2  The Aurora Fields        440000 – 462000   (emberfall-layout-aurorafields.js)
       I1–J1  The Pale Rim             464000 – 486000   (emberfall-layout-palerim.js)

     Cinder Ridge (K5–O6): row 6 runs straight out of the city's open East Gate; row 5 starts at the J5 shrine
       K6–L6 The East Road 54000 · L6–M6 The Burnside 76000 · M6–N6 The Ember Flats 98000 · N6–O6 The Lava Steps 120000
       J5–K5 The Shrine Road 488000 · K5–L5 Kettleford 510000 · L5–M5 The Smokewood 532000 · M5–N5 The Cinder Flank 554000
       N5–O5 The Glass Road 576000 · columns K/L/M/N/O run 6→5→4→3 end to end: K 600000 · 622000 · 644000,
       L 668000 · 690000 · 712000, M 736000 · 758000 · 780000, N 804000 · 826000 · 848000, O 872000 · 894000 · 916000
       (K/L/M 4→3 are dead-end valleys; N4–N3 the Great Cone and O4–O3 the Dragonfall Cliffs are locks)
       row 4 east of J4: Rangeside 962000, Steamwood 984000, Scald Road 1006000, Temple Arc 1028000, Summit 1050000
       (N4–O4, a lock; ends at O4, 1072000) · row 3: N3–O3 The High Ridge 1074000 (only reached over a lock)
     (the whole table, with files: docs/map-areas.md)

   Junction heights and climates match on both sides, so turning at a crossing never drops you somewhere else:
     I6  B−120   meadow          I5  B−520  pines        J5  B−1100  farmland
     I4  B−1300  pines           J4  B−2000 high farmland
     I3  B−2600  J3  B−2900      (the near side, under the mountains)
     I2  B−2400  J2  B−2500      (the snow valley beyond the range, ~2000 below the saddles)
     I1  B−2300  J1  B−2400      (the far north rim)
     K6  B   L6  B−100   M6  B−300   N6  B−1200   O6  B−700      (Cinder Ridge, row 6)
     J5  B−1100   K5  B−600   L5  B−500   M5  B−900   N5  B−1800   O5  B−1200   (row 5)
   The Frostmere Range lies between rows 3 and 2. Its two crossings climb real mountains: foothills, then cliff bands
   that only movement magic can beat (emberfall-cold.js adds the cold), a saddle between peaks
   (emberfall-mountains.js), and a long descent into the valley. Beyond it the blizzard never stops. W.crests mark the
   saddles: standing on one sets ef_frostmere_crossed, which opens the beyond-range roads on the main menu's map.

   This file holds the shared kit (regions, junctions, caves, NPC tasks, foes, interactables) and the junction
   wiring; each segment file registers a builder in EmberfallFrontierSegs. */
(function (global) {
	'use strict';
	const SEG = global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || [];

	/* the junction points (x where you arrive, facing) */
	const J = {
		I6_west: { x: 360, face: 1 },             // Western Approach start (Valedorn Fields)
		I6_mill: { x: 256760, face: 1 },          // Millstream start
		I5_mill: { x: 276300, face: -1 },         // the I5 crossroads on the Millstream/Pineward road, heading south
		I5_pine: { x: 276300, face: 1 },          // … heading north
		I5_cause: { x: 368760, face: 1 },         // Causeway start (west end)
		I4_col: { x: 298300, face: 1 },           // the I4 crossroads on the Pineward/Hollowpine road, heading north
		I4_trav: { x: 940760, face: 1 },          // Traverse start (west end)
		J5_north: { x: 164560, face: -1 },         // the J5 shrine on the North Road/Northwatch road, heading south
		J5_pass: { x: 164560, face: 1 },           // … heading north
		J5_cause: { x: 389060, face: -1 },        // Causeway end (east end)
		J4_col: { x: 186300, face: 1 },            // the J4 high meadow on the Northwatch/Shattered Stair road, heading north
		J4_trav: { x: 960300, face: -1 },         // J4 on the Traverse / Rangeside road, heading west
		J4_row: { x: 960300, face: 1 },           // … heading east
		// Frostmere
		I3_col: { x: 320300, face: 1 },           // the I3 hunters' cairn on the Hollowpine/Frostmere Wall road, facing the mountains
		I3_foot: { x: 416760, face: 1 },          // Range Foot start (west end)
		I2_col: { x: 342300, face: 1 },           // the I2 snow camp on the Frostmere Wall/Aurora Drift road, in the valley
		I2_fields: { x: 440760, face: 1 },        // Aurora Fields start (west end)
		I1_drift: { x: 365060, face: -1 },        // Aurora Drift end
		I1_rim: { x: 464760, face: 1 },           // Pale Rim start (west end)
		J3_col: { x: 208300, face: 1 },           // the J3 watch-post on the Stair/Rimefang road, facing the mountains
		J3_foot: { x: 437060, face: -1 },         // Range Foot end (east end)
		J2_col: { x: 230300, face: 1 },           // the J2 ice-shelter on the Rimefang/Lights' Edge road, in the valley
		J2_fields: { x: 461060, face: -1 },       // Aurora Fields end (east end)
		J1_edge: { x: 253060, face: -1 },         // Lights' Edge end
		J1_rim: { x: 485060, face: -1 },           // Pale Rim end (east end)
		// Cinder Ridge — the rows (walking right = east)
		K6_row: { x: 54760, face: 1 },            // the K6 crossroads just outside the East Gate, on the East Road
		L6_row: { x: 74300, face: 1 },            // L6, on the East Road / Burnside road
		M6_row: { x: 96300, face: 1 },            // M6, Ashford, on the Burnside / Ember Flats road
		N6_row: { x: 118300, face: 1 },           // N6, on the Ember Flats / Lava Steps road
		O6_row: { x: 141060, face: -1 },          // O6, the end of the Lava Steps under the Iron Marches
		J5_row: { x: 488760, face: 1 },           // J5, the start of the Shrine Road (east from the North Road shrine)
		K5_row: { x: 508300, face: 1 },           // K5, on the Shrine Road / Kettleford road
		L5_row: { x: 530300, face: 1 },           // L5, on the Kettleford / Smokewood road
		M5_row: { x: 552300, face: 1 },           // M5, on the Smokewood / Cinder Flank road
		N5_row: { x: 574300, face: 1 },           // N5, under CinderWatch, on the Cinder Flank / Glass Road
		O5_row: { x: 597060, face: -1 },          // O5, the end of the Glass Road
		// Cinder Ridge — the columns (walking right = north, from row 6 up to row 5)
		// columns K–O: _s the row-6 start, _n / _up the row-5 crossroads near the seam (heading south / north), _4 the row-4 end
		Kc_s: { x: 600760, face: 1 }, Kc_n: { x: 620300, face: -1 }, Kc_up: { x: 620300, face: 1 }, Kc_4: { x: 642300, face: -1 }, Kc_3: { x: 642300, face: 1 },
		Lc_s: { x: 668760, face: 1 }, Lc_n: { x: 688300, face: -1 }, Lc_up: { x: 688300, face: 1 }, Lc_4: { x: 710300, face: -1 }, Lc_3: { x: 710300, face: 1 },
		Mc_s: { x: 736760, face: 1 }, Mc_n: { x: 756300, face: -1 }, Mc_up: { x: 756300, face: 1 }, Mc_4: { x: 778300, face: -1 }, Mc_3: { x: 778300, face: 1 },
		Nc_s: { x: 804760, face: 1 }, Nc_n: { x: 824300, face: -1 }, Nc_up: { x: 824300, face: 1 }, Nc_4: { x: 846300, face: -1 }, Nc_3: { x: 846300, face: 1 },
		Oc_s: { x: 872760, face: 1 }, Oc_n: { x: 892300, face: -1 }, Oc_up: { x: 892300, face: 1 }, Oc_4: { x: 914300, face: -1 }, Oc_3: { x: 914300, face: 1 },
		// row 4 east of J4: crossroads near each seam (heading east), and the O4 dead end
		K4_row: { x: 982300, face: 1 }, L4_row: { x: 1004300, face: 1 }, M4_row: { x: 1026300, face: 1 }, N4_row: { x: 1048300, face: 1 },
		O4_row: { x: 1071060, face: -1 },
		// row 3 (behind the volcano locks): N3 at the top of the Great Cone / start of the High Ridge; O3 at the Dragonfall Cliffs
		N3_col: { x: 869060, face: -1 }, N3_row: { x: 1074760, face: 1 },
		O3_col: { x: 937060, face: -1 }, O3_row: { x: 1095060, face: -1 }
	};


	/* a small campfire: logs, embers and flickering flames (or a dead one: grey ash and a thread of smoke). A lit fire
	   warms anyone standing near it (W.warmth, read by emberfall-cold.js). */
	function campfire(W, cx, cy, glow) {
		W.structs.push({ x0: cx - 80, x1: cx + 80, draw(ctx, cam, t) {
			const sx = cx - cam.x, sy = cy - cam.y;
			ctx.save();
			ctx.fillStyle = 'rgba(0,0,0,0.3)';
			ctx.beginPath(); ctx.ellipse(sx, sy - 2, 44, 7, 0, 0, Math.PI * 2); ctx.fill();
			for (const [a, l] of [[-0.35, 58], [0.32, 54], [0.05, 48]]) {
				ctx.save();
				ctx.translate(sx, sy - 8);
				ctx.rotate(a);
				ctx.fillStyle = '#4a3020';
				ctx.fillRect(-l / 2, -5, l, 10);
				ctx.fillStyle = '#6a4a30';
				ctx.fillRect(-l / 2, -5, l, 3);
				ctx.restore();
			}
			if (glow !== 'cold') {
				for (let i = 0; i < 5; i++) {
					const ph = t * (5 + i) + i * 1.7;
					const h = 24 + Math.sin(ph) * 7 + (i === 2 ? 14 : 0);
					const fx = sx + (i - 2) * 7 + Math.sin(ph * 0.7) * 2;
					const gr = ctx.createLinearGradient(0, sy - 10 - h, 0, sy - 8);
					gr.addColorStop(0, 'rgba(255,230,120,0)');
					gr.addColorStop(0.4, 'rgba(255,170,50,0.9)');
					gr.addColorStop(1, 'rgba(230,80,20,0.95)');
					ctx.fillStyle = gr;
					ctx.beginPath();
					ctx.moveTo(fx - 7, sy - 8);
					ctx.quadraticCurveTo(fx - 4, sy - 8 - h * 0.6, fx, sy - 10 - h);
					ctx.quadraticCurveTo(fx + 4, sy - 8 - h * 0.6, fx + 7, sy - 8);
					ctx.fill();
				}
				const g2 = ctx.createRadialGradient(sx, sy - 16, 4, sx, sy - 16, 90);
				g2.addColorStop(0, 'rgba(255,170,70,0.28)');
				g2.addColorStop(1, 'rgba(255,170,70,0)');
				ctx.fillStyle = g2;
				ctx.fillRect(sx - 90, sy - 106, 180, 180);
			} else {
				ctx.fillStyle = '#8a8a88';
				ctx.beginPath(); ctx.ellipse(sx, sy - 6, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
				ctx.strokeStyle = 'rgba(200,200,205,0.25)';
				ctx.lineWidth = 3;
				ctx.beginPath();
				ctx.moveTo(sx, sy - 10);
				for (let k2 = 1; k2 < 8; k2++) ctx.lineTo(sx + Math.sin(t * 1.3 + k2) * 6 + k2 * 2, sy - 10 - k2 * 12);
				ctx.stroke();
			}
			ctx.restore();
		} });
		if (glow && glow !== 'cold') {
			W.glows = W.glows || [];
			W.glows.push({ x: cx, y: cy - 30, r: 260, a: 0.9 });
		}
		if (glow !== 'cold') {
			W.warmth = W.warmth || [];
			W.warmth.push({ x: cx, y: cy, r: 260 });
		}
	}

	function drawMouth(ctx, cam, x, y, v, t) {
		/* a dark arched opening in the slope, ringed with rough stone (or a timber frame for a mine) */
		const A = global.EmberfallArt;
		const sx = x - cam.x, sy = y - cam.y;
		if (sx < -200 || sx > ctx.canvas.width + 200) return;
		const w = v.mouthW || 120, hh = v.mouthH || 150;
		ctx.save();
		ctx.beginPath();
		ctx.moveTo(sx - w / 2, sy + 6);
		ctx.lineTo(sx - w / 2, sy - hh + w / 2);
		ctx.arc(sx, sy - hh + w / 2, w / 2, Math.PI, 0);
		ctx.lineTo(sx + w / 2, sy + 6);
		ctx.closePath();
		const g = ctx.createLinearGradient(0, sy - hh, 0, sy);
		g.addColorStop(0, '#050404');
		g.addColorStop(1, '#16110d');
		ctx.fillStyle = g;
		ctx.fill();
		ctx.lineWidth = v.timber ? 0 : 16;
		if (!v.timber) {
			ctx.strokeStyle = A.pattern(ctx, v.cold ? 'rockfaceCold' : 'rockface', -cam.x % 300, -cam.y % 300);
			ctx.stroke();
			ctx.strokeStyle = 'rgba(0,0,0,0.35)';
			ctx.lineWidth = 4;
			ctx.stroke();
		}
		ctx.restore();
		if (v.timber) {
			// posts, a lintel and a lamp, like an old adit
			ctx.fillStyle = '#4a321e';
			ctx.fillRect(sx - w / 2 - 6, sy - hh, 16, hh + 6);
			ctx.fillRect(sx + w / 2 - 10, sy - hh, 16, hh + 6);
			ctx.fillRect(sx - w / 2 - 20, sy - hh - 16, w + 40, 20);
			ctx.fillStyle = 'rgba(255,220,170,0.25)';
			ctx.fillRect(sx - w / 2 - 20, sy - hh - 16, w + 40, 3);
			const fl = 0.8 + Math.sin(t * 9) * 0.1;
			const lg = ctx.createRadialGradient(sx, sy - hh + 22, 2, sx, sy - hh + 22, 60);
			lg.addColorStop(0, 'rgba(255,196,110,' + 0.5 * fl + ')');
			lg.addColorStop(1, 'rgba(255,196,110,0)');
			ctx.fillStyle = lg;
			ctx.fillRect(sx - 60, sy - hh - 38, 120, 120);
			ctx.fillStyle = '#ffd27a';
			ctx.fillRect(sx - 4, sy - hh + 14, 8, 12);
		}
		if (v.snowy) {
			ctx.fillStyle = 'rgba(245,249,252,0.95)';
			ctx.beginPath();
			ctx.ellipse(sx, sy - hh - 6, w * 0.62, 10, 0, Math.PI, 0);
			ctx.fill();
		}
	}
	function drawDaylight(ctx, cam, x, floor, h) {
		/* inside the cave, a soft shaft of light where the way out is */
		const sx = x - cam.x, sy = floor - cam.y;
		if (sx < -200 || sx > ctx.canvas.width + 200) return;
		ctx.save();
		ctx.globalCompositeOperation = 'lighter';
		const g = ctx.createRadialGradient(sx, sy - h * 0.45, 4, sx, sy - h * 0.45, h * 0.9);
		g.addColorStop(0, 'rgba(255,240,200,0.28)');
		g.addColorStop(1, 'rgba(255,240,200,0)');
		ctx.fillStyle = g;
		ctx.fillRect(sx - h, sy - h * 1.4, h * 2, h * 1.4);
		ctx.restore();
		// an arched opening shape in the cave wall
		ctx.strokeStyle = 'rgba(255,236,190,0.35)';
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(sx - 50, sy);
		ctx.lineTo(sx - 50, sy - 110);
		ctx.arc(sx, sy - 110, 50, Math.PI, 0);
		ctx.lineTo(sx + 50, sy);
		ctx.stroke();
	}

	global.EmberfallFrontier = function (K) {
		const { E, W, A, B, M, bld, house, tree, bush, road, dress, plat, water, lamp, district, grove, scatter, ITEMS, SHOPS } = K;
		W.regions = W.regions || [];
		W.foes = W.foes || [];
		W.motes = W.motes || [];
		W.winds = W.winds || [];
		W.backStructs = W.backStructs || [];

		/* ---------------------------------------------------------------- items and shops for the frontier */
		Object.assign(ITEMS, {
			frost_draught: { name: 'Warming Draught', type: 'consumable', icon: '🍵', rarity: 'common', stats: {}, price: 20, desc: 'Spiced and bitter. Keeps the cold out of your hands for an hour.' },
			pine_resin: { name: 'Pine Resin', type: 'material', icon: '🟠', rarity: 'common', stats: {}, price: 9, desc: 'Sticky amber from the Pineward. Seals torches, boots and bad cuts.' },
			frostcap: { name: 'Frostcap Moss', type: 'material', icon: '🍃', rarity: 'common', stats: {}, price: 12, desc: 'A pale moss that only grows in shade that never sees the sun.' },
			river_pearl: { name: 'River Pearl', type: 'gem', icon: '⚪', rarity: 'uncommon', stats: { manaRegen: 1 }, price: 40, desc: 'A grey pearl from the Millstream mussel beds.' },
			old_compass: { name: 'Old Compass', type: 'material', icon: '🧭', rarity: 'uncommon', stats: {}, price: 35, desc: 'Its needle still swings north, a little east of true.' },
			climbing_rope: { name: 'Climbing Rope', type: 'material', icon: '🪢', rarity: 'common', stats: {}, price: 18, desc: 'Forty feet of tarred hemp.' },
			fur_mittens: { name: 'Fur Mittens', type: 'consumable', icon: '🧤', rarity: 'common', stats: { magicDefence: 1 }, price: 26, desc: 'Lined with rabbit. Clumsy, and worth it.' },
			lodge_key: { name: 'Pinewatch Key', type: 'key', icon: '🗝️', rarity: 'uncommon', stats: {}, price: 0, desc: 'An iron key on a leather loop. It opens the lodge’s storeroom.' },
			glass_ice: { name: 'Glassfall Shard', type: 'gem', icon: '🔹', rarity: 'rare', stats: { magicControl: 2 }, price: 80, desc: 'Crystal from behind the waterfall that does not melt in your hand.' },
			survey_lens: { name: 'Surveyor’s Lens', type: 'material', icon: '🔭', rarity: 'uncommon', stats: {}, price: 45, desc: 'A brass lens from an old theodolite.' },
			iron_ore: { name: 'Coldstone Ore', type: 'material', icon: '⛏️', rarity: 'common', stats: {}, price: 15, desc: 'Iron-grey ore with a blue sheen.' }
		});
		Object.assign(SHOPS, {
			bram: { title: 'Bram’s Satchel', stock: ['ember_herb', 'frostcap', 'ember_potion_hp', 'pine_resin'] },
			peddler: { title: 'Northern Peddler', stock: ['frost_draught', 'fur_mittens', 'climbing_rope', 'ember_torch', 'ember_rations'] },
			hadrik: { title: 'Gatehouse Stores', stock: ['frost_draught', 'ember_bandage', 'ember_rations'] }
		});

		/* ---------------------------------------------------------------- the kit */
		const talk = W.talk;
		const F = {
			flag(k) { try { return !!localStorage.getItem('magicBattle_ef_' + k); } catch (e) { return false; } },
			setFlag(k) { try { localStorage.setItem('magicBattle_ef_' + k, '1'); } catch (e) {} },
			taken(id) { try { return !!localStorage.getItem('magicBattle_road_' + id); } catch (e) { return false; } },
			give(id) { if (typeof global.addRoadFind === 'function') global.addRoadFind(id); }
		};
		const kit = Object.assign({}, K, {
			F, J, talk,
			region(id, x0, name, grid, o) {
				o = o || {};
				const r = { id, x0, x1: x0 + 22000, name, grid, start: x0 + 900 };
				W.regions.push(r);
				if (!o.openStart) W.walls.push(x0 + 260);
				if (!o.openEnd) W.walls.push(x0 + 21740);
				return r;
			},
			/* mountain shoulders closing both ends of a segment (a wall you cannot climb) */
			ends(x0, yStart, yEnd, o) {
				// an open end runs on, level, into the next road on the same line (no wall, no transition)
				o = o || {};
				if (o.openStart) E.ground([[x0, yStart], [x0 + 620, yStart]]);
				else {
					E.ground([[x0, B - 2700], [x0 + 300, B - 2700], [x0 + 560, yStart, 'l'], [x0 + 620, yStart]]);
					E.rockBody(x0, x0 + 600);
				}
				if (o.openEnd) E.ground([[x0 + 21380, yEnd], [x0 + 22000, yEnd]]);
				else {
					E.ground([[x0 + 21380, yEnd], [x0 + 21440, yEnd], [x0 + 21700, B - 2700, 'l'], [x0 + 22000, B - 2700]]);
					E.rockBody(x0 + 21400, x0 + 22000);
				}
			},
			/* a fingerpost junction: one sign per road leaving it. each = { label, way, to: J.key, point } */
			junction(x, list, o) {
				o = o || {};
				list.forEach((j, i) => {
					const t = J[j.to];
					W.joints.push({ x: x + i * 520, w: 220, to: t.x, face: t.face, label: j.label, way: j.way, point: j.point || 1, snowy: !!o.snowy });
				});
			},
			npc(def) { const n = W.npc(def); W.npcs.push(n); return n; },
			/* an NPC with a small errand: talk → task given; when `need()` is true, talk again → reward, then `after` */
			taskNpc(def, task) {
				const n = W.npc(def);
				const key = 'task_' + task.id;
				n.getDialogue = function () {
					const name = this.name, icon = this.icon;
					const L = (arr) => talk(name, icon, arr);
					if (F.flag(key + '_done')) return L(task.after);
					if (!F.flag(key)) { F.setFlag(key); return L(task.intro); }
					if (task.need()) {
						F.setFlag(key + '_done');
						if (task.reward) for (const id of [].concat(task.reward)) F.give(id);
						if (task.onDone) task.onDone();
						return L(task.done.concat(task.reward ? ['(' + [].concat(task.reward).map(id => (ITEMS[id] ? ITEMS[id].icon + ' ' + ITEMS[id].name : id)).join(', ') + ' added to your pack.)'] : []));
					}
					return L(task.waiting);
				};
				W.npcs.push(n);
				return n;
			},
			foe(type, x, o) { W.foes.push(Object.assign({ type, x }, o || {})); },
			loot(id, x, text, item, o) { const l = Object.assign({ id: 'ef_' + id, x: x - 60, w: 120, text, item }, o || {}); W.loots.push(l); return l; },
			lore(x, label, title, lines, o) {
				W.interacts.push(Object.assign({ x: x - 70, w: 140, label, title, text: lines[0], more: lines.slice(1), icon: '🪨', verb: 'read' }, o || {}));
			},
			use(x, label, fn, o) { W.interacts.push(Object.assign({ x: x - 70, w: 140, label, use: fn, verb: 'use' }, o || {})); },
			/* a cave: a mouth in the hillside at `mouth` (press E) leading to a hollow dug well under the ground — the
			   interior is a real void in the terrain with its own floor, so the creatures in it fight you there.
			   v = { mouth, x, w, h, name, dark, depth, vines, timber, wall, lamps: [x...], exitAt: 'L'|'R' } */
			cave(v) {
				const h = v.h || 230;
				let lo = -1e9;
				for (let x = v.x - 60; x <= v.x + v.w + 60; x += 16) lo = Math.max(lo, E.surf(x));
				const floor = Math.round(lo + (v.depth || 200) + h);
				const top = floor - h;
				const vo = { x: v.x, y: top, w: v.w, h, arch: v.arch == null ? 70 : v.arch, wall: v.wall === 'stone' ? 'stone' : null, dark: v.dark !== false, name: v.name };
				W.voids.push(vo);
				plat(v.x - 40, floor, v.w + 80, 80);
				plat(v.x - 40, top - 80, v.w + 80, 80);
				plat(v.x - 40, top - 80, 44, h + 160, { wall: true });
				plat(v.x + v.w - 4, top - 80, 44, h + 160, { wall: true });
				const inX = v.exitAt === 'R' ? v.x + v.w - 170 : v.x + 50;
				const my = E.surf(v.mouth);
				W.portals = W.portals || [];
				W.portals.push({ x: v.mouth - 60, w: 120, y: my, toX: inX + 40, toY: floor, label: v.name });
				W.portals.push({ x: inX, w: 120, y: floor, toX: v.mouth - 18, toY: my, label: 'into the daylight', verb: 'climb out' });
				// the mouth outside and the shaft of daylight inside
				W.structs.push({ x0: v.mouth - 200, x1: v.mouth + 200, draw: (ctx, cam, t) => drawMouth(ctx, cam, v.mouth, my, v, t) });
				W.structs.push({ x0: inX - 100, x1: inX + 220, draw: (ctx, cam, t) => drawDaylight(ctx, cam, inX + 60, floor, h) });
				if (v.vines) kit.curtain(v.mouth - 70, my - 230, 140);
				for (const lx of v.lamps || []) W.lamps.push({ x: lx, y: floor, h: 100 });
				vo.floor = floor;
				return vo;
			},
			stairs(x0, x1, mat) { W.structs.push({ kind: 'steps', x0, x1, mat: mat || 'stone' }); },
			ledge(x, y, w, art) { return plat(x, y, w, 22, { thin: true, oneway: true, art: art || 'corbel' }); },
			fall(x, top, bottom, w, o) { W.falls.push(Object.assign({ x, top, bottom, w }, o || {})); },
			motes(x0, x1, col) { W.motes.push({ x0, x1, col }); },
			wind(x0, x1, k) { W.winds.push({ x0, x1, k }); },
			zone: E.zone,
			curtain(x, top, w) {
				// hanging vines in front of a cave mouth
				for (let k = 0; k < w; k += 46) bush(k % 92 ? 'vine1' : 'vine0', x + k, 200 + (k * 37 % 90), { y: top + 210, layer: 'front', alpha: 0.95 });
			},
			snowy(x0, x1) { E.material(x0, x1, M.snow); },
			campfire(cx, cy, glow) { campfire(W, cx, cy, glow); },
			/* keep scattered rocks and plants off cliff edges and steps: drop any flora prop within r of an x in xs */
			clearProps(xs, r) {
				for (let i = W.props.length - 1; i >= 0; i--) {
					const p = W.props[i];
					if (p.kind === 'flora' && p.layer !== 'back' && xs.some(x => Math.abs(p.x - x) < r)) W.props.splice(i, 1);
				}
			},
			/* warmth with no fire of its own drawn (a fire that is part of a sprite, a hearth indoors) */
			warmth(cx, cy, r) { W.warmth.push({ x: cx, y: cy, r: r || 260 }); },
			/* cold ground (emberfall-cold.js): from x0 to x1 the cold meter fills at `rate` (1 = full in ~40 s), easing in
			   over the first `ramp` px */
			cold(x0, x1, rate, ramp) { W.coldZones.push({ x0, x1, rate, ramp: ramp || 0 }); },
			/* the top of a Frostmere crossing: standing above `y` between x0 and x1 counts as having crossed the range */
			crest(x0, x1, y, name) { W.crests.push({ x0, x1, y, name }); },
			/* a gale (emberfall-cold.js): gusts that shove the player toward −x (back south, off the shelves) */
			gale(x0, x1, push) { W.gales.push({ x0, x1, push }); },
			/* a slip zone: steep rock here (steeper than E.SLIP) gives no footing — you slide off and cannot jump from it */
			slip(x0, x1) { W.slips.push({ x0, x1 }); },
			/* heat (emberfall-cold.js): the heat meter fills here at `rate` (1 = full in ~50 s), easing in and out over `ramp` */
			heat(x0, x1, rate, ramp) { W.heatZones.push({ x0, x1, rate, ramp: ramp || 0 }); },
			/* shade: under cover from the heat (a cave mouth, an overhang, a village street) */
			shade(x0, x1) { W.shades.push({ x0, x1 }); },
			/* falling ash and rising embers in the air (emberfall-life.js), strength 0..1 */
			ash(x0, x1, k) { W.ashZones.push({ x0, x1, k }); },
			/* smoke haze in the air (emberfall-cold.js), strength 0..1 */
			smog(x0, x1, k, o) { W.smogs.push({ x0, x1, k, steam: !!(o && o.steam) }); },      // o.steam: white steam instead of brown smoke
			/* lava: a molten pool or river from x0 to x1 whose surface is at world y. Touching it burns (emberfall-cold.js);
			   it is drawn glowing and crusted (emberfall-fire.js). o.bridge lays a stone bridge across it. */
			lava(x0, x1, y, o) {
				o = o || {};
				const L = Object.assign({ x0, x1, y }, o);
				W.lavas.push(L);
				// (no point glows: the lava renderer casts its own glow up off the whole surface)
				if (global.EmberfallFire) global.EmberfallFire.lava(W, L);
				if (o.bridge) {
					plat(x0 - 80, y - (o.bridgeH || 90), x1 - x0 + 160, 26, { thin: true, oneway: true, art: 'planks' });
					W.structs.push({ kind: 'trestle', x0: x0 - 80, x1: x1 + 80, deck: y - (o.bridgeH || 90), bottom: y + 40 });
				}
				return L;
			},
			/* a blizzard (emberfall-cold.js): a whiteout of driving snow from x0 to x1 at strength k, easing in over `ramp` */
			blizzard(x0, x1, k, ramp) { W.blizzards.push({ x0, x1, k, ramp: ramp || 0 }); }
		});
		W.gales = W.gales || [];
		W.heatZones = W.heatZones || [];
		W.shades = W.shades || [];
		W.ashZones = W.ashZones || [];
		W.smogs = W.smogs || [];
		W.lavas = W.lavas || [];
		W.blizzards = W.blizzards || [];
		W.warmth = W.warmth || [];
		W.coldZones = W.coldZones || [];
		W.crests = W.crests || [];

		/* ---------------------------------------------------------------- climate of the old roads */
		// the King's North Road: farmland, the pinewood, then high farmland at the J5 shrine
		E.zone(144000, 156600, 'farm', 0, 0);
		E.zone(156600, 162800, 'pine', 0, 0);
		E.zone(162800, 166000, 'farm', 0, 0);

		/* ---------------------------------------------------------------- junctions on the old roads */
		// I6: the Western Approach starts in Valedorn Fields at the hedgerow — the Millstream runs north from here
		kit.junction(140, [{ label: 'The Upper Millstream', way: 'North', to: 'I6_mill', point: -1 }]);
		// J5: the shrine at the end of the King's North Road — west along the Kingsline, north up the pass
		// (the Northwatch Pass carries straight on north from here: no sign needed for it)
		kit.junction(163900, [{ label: 'The Kingsline Causeway', way: 'West', to: 'J5_cause', point: -1 }, { label: 'The Shrine Road', way: 'East', to: 'J5_row', point: 1 }], {});
		// the shrine's old remark about three roads now comes true
		E.material(164300, 165700, M.meadow);

		for (const build of SEG) build(kit);

		/* settle the new regions' props on the ground (Frostmere and Cinder Ridge are built from many layered edits —
		   streams, pools, cliffs, flattened pads — after their props were placed): every ground prop is re-seated on
		   the lowest point of its footprint so it never hovers, one that would stand on too steep a slope (or in water
		   or lava) is dropped, and nothing is left inside a cliff face */
		{
			const NEW = new Set(['eastroad', 'burnside', 'emberflats', 'lavasteps', 'shrineroad', 'kettleford', 'smokewood', 'cinderflank', 'glassroad',
				'gatelane', 'orchardclimb', 'burnline', 'craterroad', 'obsidianrun', 'hollowpine', 'frostwall', 'auroradrift', 'shatteredstair',
				'rimefang', 'lightsedge', 'rangefoot', 'aurorafields', 'palerim',
				'uplandslane', 'steamway', 'westarc', 'sulphurclimb', 'shoulderroad', 'rangeside', 'thaw', 'scaldroad', 'templearc', 'summit',
				'icefall', 'mistwater', 'cinderfrost', 'greatcone', 'dragonfall', 'highridge']);
			const spans = W.regions.filter(r => NEW.has(r.id)).map(r => [r.x0, r.x0 + 22000]);
			const inNew = (x) => spans.some(([a, b]) => x >= a && x < b);
			const wet = (x) => W.water.some(q => !q.frozen && x > q.x0 - 10 && x < q.x1 + 10) || (W.lavas || []).some(L => x > L.x0 - 30 && x < L.x1 + 30);
			for (let i = W.props.length - 1; i >= 0; i--) {
				const p = W.props[i];
				if (p.layer === 'cave' || p.placed || !inNew(p.x)) continue;
				if (p.kind !== 'flora' && p.kind !== 'road') continue;
				const tree = /pine|spruce|oak|birch|apple|willow|dead/.test(p.name);
				const half = Math.max(20, tree ? 30 : p.h * 0.4);
				const ys = [E.surf(p.x - half), E.surf(p.x), E.surf(p.x + half)];
				const lo = Math.max(...ys), hi = Math.min(...ys), spread = lo - hi;
				if (!/reeds/.test(p.name) && wet(p.x)) { W.props.splice(i, 1); continue; }
				// trees grow out of slopes (their trunk base sits at the centre); everything else must sit on it
				if (!tree && spread > Math.max(36, p.h * 0.45)) { W.props.splice(i, 1); continue; }
				if (tree && spread > 120) { W.props.splice(i, 1); continue; }
				if (Math.abs((p.y || 0) - E.surf(p.x)) < 4) p.y = tree ? ys[1] : lo - Math.min(8, spread * 0.25);
			}
		}
		W.districts.sort((a, b) => a.x - b.x);
	};
})(typeof window !== 'undefined' ? window : globalThis);
