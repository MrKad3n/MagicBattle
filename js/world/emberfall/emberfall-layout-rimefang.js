/* J3–J2 — The Rimefang Col (122000 – 144000; walking right = north). THE EAST CROSSING — the harder lock.
   The old kings' stair once climbed this mountain; the mountain shrugged it off. What is left: the broken foot of the
   stair, then three sheer cliff bands of 720–740 px (a jump plus a launch of about Power 8, or chained launches),
   a crevasse and a gullet between them, and a gale pouring down through the notch in the ridge that shoves you back
   off every snowfield (kit.gale, emberfall-cold.js). The notch (≈ B−5000) between the Rimefang's two fangs is the
   coldest place in the world. North of it, the mountain's back falls 2500 px to the snow valley and the blizzard
   (the J2 ice-shelter). Runs straight on (no transition) from the Shattered Stair and into the Lights' Edge. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, scatter } = k;
		const MT = global.EmberfallMountains;
		const X = 122000;
		const x = (u) => X + u;
		k.region('rimefang', X, 'The Rimefang Col', 'J3 — J2', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land */
		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		const BANDS = [[2000, -3060, -3780], [3600, -3660, -4400], [5100, -4260, -4980]];
		const band = ([u, lo, hi]) => [[u, lo], [u + 8, hi]];
		k.ends(X, B - 2900, B - 2500, { openStart: true, openEnd: true });
		G([
			[620, -2900], [1100, -2930],
			// the broken foot of the old stair, half buried in scree
			[1500, -2990], [1992, -3060],
			// THE FIRST BAND (720)
			...band(BANDS[0]),
			// the gale snowfield
			[2400, -3860], [2900, -3960],
			// the crevasse (280)
			[2908, -3680], [3592, -3660],
			// THE SECOND BAND (740)
			...band(BANDS[1]),
			// the upper snowfield
			[3900, -4480], [4300, -4560],
			// the gullet (270): a couloir that runs back down under the last band
			[4308, -4290], [4700, -4270], [5092, -4260],
			// THE THIRD BAND (720) — the notch itself
			...band(BANDS[2]),
			// THE NOTCH: the col between the Rimefang's two fangs
			[5400, -5020], [5900, -5040], [6400, -5000],
			// the north side: long snow slopes and rock steps down to the valley
			[7000, -4880], [7600, -4800],
			[7608, -4540],                          // rock step (260)
			[8300, -4420], [9000, -4260],
			[9008, -4000],                          // rock step (260)
			[9800, -3860], [10600, -3700],
			[10608, -3440],                         // rock step (260)
			[11400, -3300], [12400, -3120], [13400, -2960],
			// the glacier's snout and its outwash
			[14400, -2800], [15000, -2760],
			[15008, -2520],                         // the ice front (240)
			[15800, -2560], [16400, -2500], [17200, -2540], [18000, -2500], [21380, -2500]
		]);
		E.rough(x(1100), x(1990), 26, 1501);
		E.rough(x(2010), x(2900), 14, 1502);
		E.rough(x(4310), x(5090), 18, 1503);
		E.rough(x(6400), x(7600), 20, 1504);
		E.rough(x(7610), x(14400), 24, 1505);
		E.rough(x(15010), x(18000), 30, 1506);
		E.material(x(0), x(22000), M.deep);
		E.material(x(0), x(1000), M.snow);      // the snow of the road below, until the mountain begins
		E.material(x(1100), x(2000), M.flag);
		E.material(x(15008), x(16400), M.rock);
		E.rockBody(x(1000), x(13000));
		E.zone(x(0), x(2600), 'alpine', 1, 1);
		E.zone(x(2600), x(22000), 'glacial', 1, 1);
		k.wind(x(1000), x(7600), 1);
		// the gale through the notch: hardest on the snowfields between the bands
		k.gale(x(2010), x(2900), 2.4);
		k.gale(x(3610), x(4300), 3);
		k.gale(x(5110), x(6400), 2.2);
		k.cold(x(2900), x(5100), 1.6, 1200);
		k.cold(x(5100), x(7600), 4, 300);
		k.cold(x(7600), x(22000), 0.7);
		k.crest(x(5150), x(6600), B - 4860, 'The Rimefang notch');
		k.blizzard(x(6200), x(22000), 1, 3000);

		/* ------------------------------------------------------------ the mountains around you */
		// the notch sits between the West Fang and the East Fang, the two tallest summits of the range
		MT.range(W, { xa: x(5800), ya: B - 5000, reach: 26000, px: 0.42, seed: 53, haze: 0,
			peaks: [[-5600, 340, 900, 800], [-3800, 460, 800, 700], [-1300, 760, 900, 380], [0, 230, 300, 300], [1200, 800, 380, 1000], [3200, 520, 900, 800], [5300, 420, 800, 900], [7200, 320, 900, 900]] });
		MT.range(W, { xa: x(5800), ya: B - 5000, reach: 30000, px: 0.2, seed: 91, haze: 0.28, h0: 0.44, tone: [126, 140, 164],
			peaks: [[-8200, 380, 1500, 1500], [-5000, 560, 1400, 1400], [-1800, 660, 1500, 1500], [1800, 600, 1500, 1500], [5200, 540, 1500, 1500], [8400, 400, 1500, 1500]] });
		for (const [u, lo, hi] of BANDS) MT.cliff(W, x(u + 4), B + hi, B + lo, { seed: u + 7 });
		for (const u of [7604, 9004, 10604, 15004]) MT.cliff(W, x(u + 4), E.surf(x(u - 16)), E.surf(x(u + 16)), { seed: u, side: -1 });

		/* ------------------------------------------------------------ the foot of the Col */
		district(x(600), 'The Foot of the Col');
		for (const [u, r] of [[1250, 0.08], [1450, -0.05], [1700, 0.12]]) bush(x(u), 110, { sink: 14, rot: r });
		k.lore(x(1600), 'the broken stair', 'The end of the King’s Stair', [
			'The last steps of the old stair end against the rock in mid-flight, as if the mountain had simply grown over them.',
			'Above, three bands of ice-glazed stone climb toward the notch between the Rimefang’s fangs. The wind coming down out of it never stops.'
		]);
		k.foe('iceArcher', x(1100), { range: 80, detect: 760 });

		/* ------------------------------------------------------------ bands, crevasse, gullet */
		district(x(2000), 'The Gale Snowfield');
		district(x(2900), 'The Crevasse');
		for (const u of [3050, 3350]) bush('ice1', x(u), 200, { layer: 'back' });
		k.lore(x(3200), 'the rope', 'A frozen rope', ['A rope hangs down the second band from somewhere far above, frozen as stiff as a pole. It snaps when you touch it.']);
		k.loot('crevasse-kit', x(3450), 'Wedged in the ice: a climber’s kit-bag, burst open. One Warming Draught is still whole.', 'frost_draught', { where: 'the kit-bag' });
		district(x(4300), 'The Gullet');
		k.campfire(x(4600), E.surf(x(4600)), 'cold');
		k.lore(x(4800), 'the last camp', 'A last camp', [
			'A hollow scraped in the snow under the final band. A cold fire-ring, a grey cloak folded as a pillow, and a journal, its last page facing up:',
			'"Third band tomorrow. My hands won’t make the shape of the spell any more. If I can light a fire I can do it. If I can light a fire. — V."'
		], { icon: '📓' });
		k.loot('v-cloak', x(4950), 'Under the grey cloak, wrapped in it to keep the cold off: a lens of aurora glass, and a letter addressed to "Tamsin, at the Traverse".', 'aurora_glass', { where: 'the cloak', icon: '🧥' });
		k.foe('frostWraith', x(4500), { range: 200, hp: 300 });

		/* ------------------------------------------------------------ the notch */
		district(x(5100), 'The Rimefang Notch');
		for (const [u, h] of [[5300, 280], [6300, 300]]) bush('ice1', x(u), h);
		bld('marker', x(5800), { w: 140, h: 260, seed: 1511, snow: true, post: { x: 70, h: 230, w: 60 } }, { key: 'rf-crest' });
		k.lore(x(5870), 'the notch post', 'The Rimefang notch', [
			'The wind is a solid thing here. A single stone post, the last of the kings’ waymarks, cut with a crown and the words "THE KING WENT UP".',
			'North, the mountain falls away into a white roar: the valley, buried in a storm that never stops.'
		]);
		k.loot('notch-ice', x(6100), 'In the lee of the post the ice is old and clear, full of trapped light. You prise a shard free.', 'crest_ice', { where: 'the old ice', icon: '🧊' });
		k.foe('glacierSentinel', x(6300), { range: 120, hp: 1600, name: 'The Notch Warden' });

		/* ------------------------------------------------------------ the north side, down to J2 */
		district(x(6800), 'The Windward Snows');
		scatter(x(6800), x(13000), 280, ['rock-snow0'], 50, 140, 1521);
		for (const u of [8600, 11800]) bush('boulder-snow0', x(u), 160, { sink: 20 });
		k.foe('frostMantis', x(9400), { range: 260, hp: 480 });
		k.foe('cryoMage', x(12000), { range: 200, hp: 300 });
		district(x(13000), 'The Glacier Snout');
		for (const u of [13500, 14300]) bush('ice1', x(u), 190);
		scatter(x(15050), x(17600), 200, ['rock-snow0', 'boulder-snow0'], 60, 160, 1522);
		k.foe('frostWraith', x(16200), { range: 260, hp: 340 });

		k.clearProps([...BANDS.map(b => x(b[0])), x(2904), x(4304), x(7604), x(9004), x(10604), x(15004)], 170);

		/* ------------------------------------------------------------ J2: the ice-shelter */
		district(x(18400), 'The J2 Ice-Shelter');
		bld('shelter', x(19100), { w: 320, h: 170, seed: 1531, snow: true }, { key: 'rf-shelter' });
		k.campfire(x(19600), E.surf(x(19600)));
		k.junction(x(20000), [{ label: 'The Aurora Fields', way: 'West', to: 'J2_fields', point: -1 }], { snowy: true });
		k.lore(x(19250), 'the shelter', 'An ice-shelter', ['A half-dome of snow blocks with a windbreak of old shields — the kings’ shields, the crowns on them almost worn away. Inside, a fire that someone tends, though there is no one here.'], { icon: '🛖' });
	});
})(typeof window !== 'undefined' ? window : globalThis);
