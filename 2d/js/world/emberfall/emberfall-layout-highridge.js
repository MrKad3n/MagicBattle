/* N3–O3 — The High Ridge (1074000 – 1096000; walking right = east). Row 3. Only reached over a lock.
   From the caldera rim at N3 (the top of the Great Cone) east along the narrow ridge between the two craters to O3 (the
   top of the Dragonfall Cliffs). It starts hot and smoking, crosses the bones of something enormous, rises into a
   saddle high enough that snow lies on it — the range is right there to the north — and stays in the
   snow of Dragon's Crown down to the Dragonfall Lookout. Both ends are signs (turns): south down the Great Cone, south down the Dragonfall Cliffs. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 1074000;
		const x = (u) => X + u;
		k.region('highridge', X, 'The High Ridge', 'N3 — O3');
		const G = C.G(k, X);
		// both ends sit on high ground; the region's walls close them (there is nothing further on this line yet)
		k.ends(X, B - 5800, B - 5200, { openStart: true, openEnd: true });
		G([
			[0, -5800], [1800, -5800], [3000, -5850], [4400, -5880],         // the crater's edge
			[5600, -5860], [7600, -5820], [9000, -5780],                     // the bone field
			[10200, -5720], [11400, -5660], [12600, -5640], [14000, -5620],  // the snow saddle
			[15200, -5540], [16400, -5440], [17600, -5340],                  // down to the lookout
			[18600, -5260], [19400, -5200], [22000, -5200]
		]);
		E.rough(x(1800), x(5200), 20, 4901);
		E.rough(x(9400), x(17400), 22, 4902);
		E.material(x(0), x(22000), M.ash);
		E.material(x(0), x(4400), M.basalt);
		E.material(x(9800), x(22000), M.deep);
		E.rockBody(x(0), x(22000));
		// fire, then the snow of Dragon's Crown — eased, never in one jump
		E.zone(x(0), x(6000), 'ember', 0, 0);
		E.zone(x(6000), x(8600), 'scorch', 0, 0);
		E.zone(x(8600), x(22000), 'peak', 0.5, 0.8);
		k.ash(x(0), x(9000), 0.8);
		k.heat(x(0), x(6000), 0.9, 1500);
		k.wind(x(9000), x(22000), 0.5);
		k.cold(x(10000), x(22000), 0.25, 1500);
		k.smog(x(0), x(4000), 0.5);

		// north: the Frostmere Range right beside the ridge; south and behind: the two smoking craters
		MT.range(W, { xa: x(12000), ya: B - 7000, reach: 30000, px: 0.4, seed: 4911, haze: 0.06, hs: 0.75,
			peaks: [[-9000, 520, 900, 900], [-5600, 640, 900, 800], [-2400, 780, 900, 800], [800, 880, 900, 900], [4000, 720, 900, 900], [7400, 600, 1000, 1000]] });
		MT.range(W, { xa: x(12000), ya: B - 7000, reach: 34000, px: 0.18, seed: 4913, haze: 0.3, h0: 0.42, hs: 0.7, tone: [126, 140, 164],
			peaks: [[-8000, 520, 1600, 1400], [-4000, 700, 1500, 1300], [0, 820, 1300, 1600], [4000, 700, 1400, 1300], [8000, 560, 1500, 1500]] });
		MT.range(W, { xa: x(2000), ya: B - 6600, reach: 24000, px: 0.28, seed: 4915, haze: 0.14, h0: 0.46, hs: 0.4, snow: false, lava: true, tone: [66, 54, 52], hazeCol: '150,100,80',
			peaks: [[-6000, 380, 1100, 1100], [-2600, 520, 1200, 1100], [1400, 440, 1000, 1200], [5000, 360, 1200, 1200]], plume: [-2600, 520], plumeK: 0.8 });

		/* ------------------------------------------------------------ the crater's edge, N3 */
		district(x(600), 'The Crater’s Edge');
		k.junction(x(1000), [{ label: 'The Great Cone (down to N4)', way: 'South', to: 'N3_col', point: -1 }]);
		C.vent(k, X, 2400);
		C.vent(k, X, 3800);
		scatter(x(1400), x(5400), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 4921, { char: true });
		k.lore(x(1700), 'the ridge', 'The High Ridge', ['East of the caldera the rim narrows to a ridge, a knife of rock between the great crater and the Dragonfall, with the range standing over it to the north. The wind up here is cold on one cheek and hot on the other.']);
		k.foe('fireSprite', x(4200), { range: 220, hp: 320 });

		/* ------------------------------------------------------------ the bone field */
		district(x(5400), 'The Bone Field');
		C.bones(k, x(6000), { len: 2600, s: 1.25, dir: 1, seed: 21 });
		C.bones(k, x(8900), { parts: 'ribs', len: 600, s: 0.7, seed: 22 });
		k.lore(x(5800), 'the bones', 'The bones', [
			'Right across the ridge lies a skeleton longer than a street: a spine bowed like a bridge, ribs standing up out of the ash like the frame of a burnt hall, a skull with horns swept back along the rock.',
			'It has lain here so long the ash has half buried it. Nobody knows what it was, or what brought it down.'
		]);
		k.loot('hr-scale', x(7400), 'Under the ribs, where the ash is shallow, a single scale as broad as a shield, grey and dull. It does not even warm in the heat.', 'dragon_scale', { where: 'the ribs', icon: '🐉' });
		k.foe('emberMage', x(8200), { range: 240, hp: 640 });

		/* ------------------------------------------------------------ the snow saddle */
		district(x(9800), 'The Snow Saddle');
		scatter(x(9800), x(15000), 260, ['boulder-snow0', 'ice0', 'dead-snow0'], 50, 120, 4931);
		k.lore(x(11800), 'the saddle', 'The snow saddle', ['High enough here that the snow wins: it lies on the ridge in a white saddle, grey-streaked with ash, and the Frostmere peaks stand right over it. East of here it doesn’t stop.']);
		k.foe('frostWraith', x(11000), { range: 260, hp: 560 });
		k.foe('iceArcher', x(13600), { range: 120, detect: 800, hp: 420 });
		k.foe('snowBeast', x(14600), { range: 300, hp: 1300 });

		/* ------------------------------------------------------------ down to the lookout, O3 */
		district(x(15800), 'Above the Dragonfall');
		scatter(x(15600), x(21300), 300, ['boulder-snow0', 'ice0', 'dead-snow0'], 50, 120, 4941);
		C.bones(k, x(17000), { parts: 'skull', dir: 1, s: 0.8, seed: 23 });
		k.foe('frostWraith', x(16400), { range: 220, hp: 560 });
		bld('marker', x(20500), { w: 110, h: 190, seed: 4951, stones: [{ x: 55, w: 54, h: 170, lean: -0.03, glyph: 'ᛟ' }] }, { key: 'hr-end' });
		k.lore(x(19300), 'the view east', 'The Dragonfall Lookout', ['The ridge ends at the top of the Dragonfall Cliffs. East, over the edge, the land falls away to the Observatory’s spur, and beyond it the pale Bonefields under the peaks of Dragon’s Crown.']);
		k.junction(x(20100), [{ label: 'The Dragonfall Cliffs (down to O4)', way: 'South', to: 'O3_col', point: -1 }]);
		void M;
	});
})(typeof window !== 'undefined' ? window : globalThis);
