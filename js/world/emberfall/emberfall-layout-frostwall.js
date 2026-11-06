/* I3–I2 — The Frostmere Wall (234000 – 256000; walking right = north). THE WEST CROSSING — a natural lock.
   The road climbs over the Frostmere Range through a saddle between two great peaks. Up from the hunters' cairn:
   rolling foothills of scree and old snow; the mountain's flank, where three cliff bands (560–620 px, sheer) stand
   between steep snowfields and a bergschrund; then the saddle itself, a windswept col with the summits towering on
   either side. A plain jump (~360 px) clears none of the bands: you need movement magic — a self-cast knockback
   launch of about Power 5 or more from the top of a jump, chained launches, a strong forceJump, a teleport or portal,
   or a wall-sticking spell. Up there the cold kills (emberfall-cold.js).
   North of the saddle the mountain's long back falls away — snow slopes, rock steps you can always jump back up,
   a glacier tongue and its moraine — 2400 px down into the snow valley and the blizzard (I2 snow camp).
   Runs straight on (no transition) from the Hollowpine Ascent and into the Aurora Drift. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, district, scatter, grove } = k;
		const MT = global.EmberfallMountains;
		const X = 234000;
		const x = (u) => X + u;
		k.region('frostwall', X, 'The Frostmere Wall', 'I3 — I2', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land
		   A band is a rise inside one 8 px column: [u, low], [u + 8, high]. Everything else is walkable (slopes
		   under ~0.6) or a step down of ≤ 300 px (you can always jump back up it). */
		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		const BANDS = [[3200, -3040, -3600], [4600, -3560, -4180], [6400, -4300, -4860]];
		const band = ([u, lo, hi]) => [[u, lo], [u + 8, hi]];
		k.ends(X, B - 2600, B - 2400, { openStart: true, openEnd: true });
		G([
			[620, -2600], [1100, -2650],
			// the foothills: swells of scree and old snow, steepening
			[1600, -2760], [2000, -2800], [2500, -2930], [2800, -2960], [3192, -3040],
			// THE FIRST BAND (560)
			...band(BANDS[0]),
			// the lower snowfield, steep and rising
			[3500, -3700], [3800, -3790], [4000, -3830],
			// the bergschrund: a drop (270) into the gap where the snowfield pulls away from the rock
			[4008, -3560], [4592, -3560],
			// THE SECOND BAND (620)
			...band(BANDS[1]),
			// the upper snowfield, up to a shoulder, then down a little into a hanging bowl
			[4900, -4290], [5300, -4400], [5600, -4420], [5900, -4360], [6392, -4300],
			// THE THIRD BAND (560): the headwall under the saddle
			...band(BANDS[2]),
			// THE SADDLE: a windswept col between the peaks
			[6700, -4920], [7100, -4960], [7500, -4940], [7900, -4900],
			// the north side: the mountain's long back, falling to the valley
			[8500, -4780], [9000, -4700],
			[9008, -4440],                          // a rock step (260)
			[9600, -4360], [10200, -4200], [10700, -4100],
			[10708, -3840],                         // a rock step (260)
			[11400, -3720], [12200, -3560],
			// the glacier tongue: a long, gentle ramp of blue ice
			[13000, -3380], [14200, -3140], [15200, -2960],
			[15208, -2700],                         // the ice front (260)
			// the moraine: a jumble of ridges where the glacier dropped its rubble
			[15700, -2620], [16100, -2660], [16500, -2560], [16900, -2600], [17400, -2480],
			// the valley floor and I2
			[18000, -2420], [18600, -2400], [21380, -2400]
		]);
		E.rough(x(1100), x(3190), 26, 1401);
		E.rough(x(3210), x(4000), 14, 1402);
		E.rough(x(4610), x(6390), 18, 1403);
		E.rough(x(9010), x(10700), 22, 1404);
		E.rough(x(10710), x(12200), 22, 1405);
		E.rough(x(15210), x(17600), 34, 1406);
		E.material(x(0), x(22000), M.deep);
		E.material(x(0), x(1000), M.snow);      // the snow of the road below, until the mountain begins
		E.material(x(1100), x(3200), M.rock);
		E.material(x(15210), x(17500), M.rock);
		E.rockBody(x(1000), x(12400));
		E.rockBody(x(15200), x(17600));
		E.zone(x(0), x(3000), 'alpine', 1, 1);
		E.zone(x(3000), x(22000), 'glacial', 1, 1);
		k.wind(x(1000), x(9000), 0.85);
		// the cold: it creeps in on the flank, kills on the saddle, and never lets go beyond
		k.cold(x(3600), x(6400), 1.4, 1200);
		k.cold(x(6400), x(9000), 3.2, 300);
		k.cold(x(9000), x(22000), 0.7);
		k.crest(x(6500), x(8400), B - 4800, 'The saddle of the Frostmere Wall');
		// the blizzard begins as you come over the saddle and fills the valley
		k.blizzard(x(7600), x(22000), 1, 3000);

		/* ------------------------------------------------------------ the mountains around you */
		// the near summits: the saddle sits between Frostmere's Tooth (west) and the Grey Widow (east)
		MT.range(W, { xa: x(7300), ya: B - 4950, reach: 26000, px: 0.42, seed: 31, haze: 0,
			peaks: [[-5200, 300, 900, 700], [-3600, 420, 700, 800], [-1500, 660, 1100, 520], [-300, 250, 400, 400], [1400, 720, 600, 1200], [3300, 470, 800, 900], [5200, 380, 900, 900], [7000, 300, 900, 1000]] });
		// the far range behind, hazier and higher
		MT.range(W, { xa: x(7300), ya: B - 4950, reach: 30000, px: 0.2, seed: 77, haze: 0.28, h0: 0.44, tone: [126, 140, 164],
			peaks: [[-8000, 360, 1600, 1400], [-4800, 520, 1500, 1300], [-1800, 600, 1300, 1600], [1600, 640, 1400, 1300], [4800, 520, 1500, 1500], [8200, 420, 1600, 1600]] });
		for (const [u, lo, hi] of BANDS) MT.cliff(W, x(u + 4), B + hi, B + lo, { seed: u });
		for (const u of [9004, 10704, 15204]) MT.cliff(W, x(u + 4), E.surf(x(u - 16)), E.surf(x(u + 16)), { seed: u, side: -1 });

		/* ------------------------------------------------------------ the foothills */
		district(x(600), 'The Foothills');
		for (const [u, sp, h] of [[1300, 'boulder-snow0', 170], [1900, 120], [2400, 'boulder-snow0', 190], [2900, 'rock-snow0', 110]]) bush(sp, x(u), h, { sink: 28 });
		scatter(x(700), x(3100), 170, ['rock-snow0'], 50, 130, 1407);
		grove(x(600), x(2200), 600, ['dead-snow0'], 260, 360, 1408, { layer: 'back' });
		k.lore(x(2700), 'the mountain', 'The Frostmere Wall', [
			'Above the foothills the mountain stands up in bands of grey rock, each one sheer, each with a snowfield on top of it, and far above them all the saddle between two white summits.',
			'There is no path. The hunters say only magic gets you up: something that throws you, band after band. And fire, for the cold at the top.'
		]);
		k.foe('frostWraith', x(1900), { range: 220 });

		/* ------------------------------------------------------------ the flank */
		district(x(3200), 'The Flank');
		k.lore(x(3600), 'a piton', 'An iron piton', ['Someone drove a spike into the ice here and tied a rope to it. The rope has been cut — cleanly. Below the snowfield, the bergschrund.']);
		district(x(4000), 'The Bergschrund');
		for (const u of [4150, 4400]) bush('ice1', x(u), 200, { layer: 'back' });
		k.loot('crevasse-pack', x(4300), 'At the bottom of the bergschrund, a pack that fell without its owner: a sealed draught and a little bag of glass beads.', 'frost_draught', { extra: ['ember_crystal'], where: 'the fallen pack' });
		district(x(4600), 'The Upper Snowfield');
		k.lore(x(5300), 'the frozen climbers', 'The upper snowfield', [
			'Two climbers sit with their backs to a boulder, rimed white. Neither has a staff, a wand or a fire. Their hands are still in their armpits.',
			'Between them, scratched into the ice with a knife: "TOO COLD TO CAST".'
		], { icon: '🪢' });
		bush('boulder-snow0', x(5200), 190, { sink: 20 });
		k.campfire(x(5950), E.surf(x(5950)), 'cold');
		k.loot('bowl-cache', x(6150), 'A ring of stones and a buried tin: some earlier party’s cache, re-sealed and marked with a little sun.', 'frost_draught', { extra: ['ember_potion_hp'], where: 'the tin' });
		k.foe('iceArcher', x(5600), { range: 60, detect: 800, hp: 260 });

		/* ------------------------------------------------------------ the saddle */
		district(x(6400), 'The Saddle');
		bld('marker', x(7150), { w: 120, h: 220, seed: 1411, snow: true, post: { x: 60, h: 200, w: 56 } }, { key: 'fw-crest' });
		k.lore(x(7210), 'the saddle cairn', 'The saddle of the Frostmere Wall', [
			'A cairn on the col between the peaks, every stone glazed in blue ice. A handful of names. "V." is not among them.',
			'North, the mountain falls away into white: the snow valley, and over it a storm that never lifts.'
		]);
		for (const [u, h] of [[6800, 230], [7700, 260]]) bush('ice1', x(u), h);
		k.loot('crest-ice', x(7500), 'The ice on the col is clear and blue right through. A shard snaps off in your hand and does not melt: crest ice.', 'crest_ice', { where: 'the col ice', icon: '🧊' });
		k.foe('glacierSentinel', x(7800), { range: 160, hp: 1200, name: 'The Saddle Warden' });

		/* ------------------------------------------------------------ the long descent */
		district(x(8200), 'The Mountain’s Back');
		scatter(x(8200), x(12300), 260, ['rock-snow0'], 50, 140, 1421);
		for (const u of [9800, 11600]) bush('boulder-snow0', x(u), 160, { sink: 22 });
		k.foe('cryoMage', x(10000), { range: 200, hp: 280 });
		district(x(12300), 'The Glacier Tongue');
		for (const u of [12900, 13800, 14700]) bush('ice1', x(u), 170 + (u % 5) * 10);
		k.foe('frostMantis', x(13600), { range: 240, hp: 450 });
		district(x(15200), 'The Moraine');
		scatter(x(15250), x(17600), 160, ['rock-snow0', 'boulder-snow0'], 60, 170, 1422);
		k.foe('frostWraith', x(16600), { range: 260, hp: 340 });

		k.clearProps([...BANDS.map(b => x(b[0])), x(4004), x(9004), x(10704), x(15204)], 170);

		/* ------------------------------------------------------------ I2: the snow camp */
		district(x(18200), 'The I2 Snow Camp');
		road('tent', x(19300), 160);
		k.warmth(x(19290), E.surf(x(19290)));
		k.junction(x(20000), [{ label: 'The Aurora Fields', way: 'East', to: 'I2_fields', point: 1 }], { snowy: true });
		k.lore(x(19150), 'the snow camp', 'A snow camp', [
			'Someone built a wind-wall of snow blocks here and kept a fire going a long time: the ash is deep. A spare tent, frozen into shape.',
			'Scratched into the ice beside it: an arrow pointing north, and "V. — LIGHTS — NORTH".'
		], { icon: '⛺' });
		for (const u of [20700, 21100]) bush('ice1', x(u), 180, { layer: 'back' });
	});
})(typeof window !== 'undefined' ? window : globalThis);
