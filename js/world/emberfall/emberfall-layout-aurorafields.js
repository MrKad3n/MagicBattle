/* I2–J2 — The Aurora Fields (352000 – 374000; walking right = east). Beyond the range.
   The open plateau between the two crossings: a white plain under the aurora, a frozen lake as wide as a city, the
   half-buried ruins of a frost-giant's hall, a herd of snow beasts, and very little else. Joins the I2 snow camp
   (Frostmere Wall / Aurora Drift) to the J2 ice-shelter (Rimefang / Lights' Edge). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, scatter, F } = k;
		const X = 352000;
		const x = (u) => X + u;
		k.region('aurorafields', X, 'The Aurora Fields', 'I2 — J2');

		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2400, B - 2500);
		G([
			[620, -2400], [3000, -2420],
			// the open plain
			[4000, -2460], [5600, -2440], [6400, -2480],
			// Glasswater: the great frozen lake
			[6800, -2400], [11400, -2400],
			// the giant's hall
			[12000, -2480], [14600, -2500],
			// the herd grounds and J2
			[15400, -2460], [17000, -2520], [18200, -2500], [21380, -2500]
		]);
		E.rough(x(620), x(6400), 22, 1801);
		E.rough(x(15200), x(18200), 26, 1802);
		E.material(x(0), x(22000), M.deep);
		E.material(x(6700), x(11500), M.ice);
		E.rockBody(x(12000), x(14600));
		E.zone(x(0), x(22000), 'glacial', 1, 1);
		k.wind(x(620), x(6400), 0.55);
		k.wind(x(6700), x(11500), 0.8);
		k.cold(x(0), x(22000), 0.6);
		k.blizzard(x(0), x(22000), 0.95);
		// the range you came over, all along the valley, glimpsed through the storm
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3200, reach: 16000, px: 0.3, seed: 811, haze: 0.2, h0: 0.4, tone: [118, 130, 154],
			peaks: [[-9000, 600, 1000, 900], [-6000, 760, 900, 1000], [-3000, 660, 900, 900], [0, 820, 900, 1000], [3000, 700, 900, 900], [6000, 780, 1000, 900], [9000, 620, 900, 1000]] });

		/* ------------------------------------------------------------ I2 */
		district(x(600), 'The Plain of Lights');
		k.junction(x(640), [{ label: 'The I2 Snow Camp', way: 'North & South', to: 'I2_col', point: -1 }], { snowy: true });
		scatter(x(620), x(6400), 360, ['boulder-snow0', 'ice0'], 50, 110, 1811);
		k.foe('frostMantis', x(3400), { range: 300, hp: 480 });

		/* ------------------------------------------------------------ Glasswater */
		district(x(6700), 'Glasswater');
		for (const u of [7400, 8800, 10200]) bush('ice1', x(u), 160, { layer: 'back' });
		k.lore(x(9000), 'the lake', 'Glasswater', [
			'A frozen lake so clear you can see the bottom — and the shapes lying on it: longships, a dozen of them, sails still furled, frozen in the act of crossing.',
			'Under your feet, in the ice, a sword hilt sticks up, as if someone had driven it down to mark the way.'
		], { icon: '🧊' });
		k.loot('lake-hilt', x(9200), 'You work the sword hilt loose from the ice. The blade has long rusted away, but the pommel is a cut stone the colour of the aurora.', 'aurora_glass', { where: 'the sword hilt', icon: '🗡️' });
		k.foe('crystalScarab', x(8000), { range: 360, hp: 700 });
		k.foe('frostWraith', x(10400), { range: 320, hp: 340 });

		/* ------------------------------------------------------------ the giant's hall */
		district(x(11800), 'The Giant’s Hall');
		bld('ruinGate', x(12400), { w: 560, h: 440, seed: 1821, snow: true }, { key: 'af-giantgate' });
		bld('ruin', x(13300), { w: 900, h: 220, seed: 1822, snow: true }, { key: 'af-hall' });
		k.campfire(x(13100), E.surf(x(13100)));
		k.lore(x(12680), 'the gate', 'The giant’s gate', ['A doorway built for something three times your height. The steps are worn into hollows by enormous feet. Inside, a hearth the size of a cottage — and in it, a small fire that should not still be burning.']);
		k.foe('glacierSentinel', x(14000), { range: 260, hp: 1600, name: 'Hall Guardian' });
		k.loot('giant-hoard', x(14300), 'Behind the fallen throne: a giant’s drinking horn, full of frozen mead — and at the bottom, coins from a kingdom you have never heard of.', 'crest_ice', { extra: ['ember_ruby', 'frost_draught'], where: 'the drinking horn', icon: '📯' });

		/* ------------------------------------------------------------ the herd grounds, J2 */
		district(x(15200), 'The Herd Grounds');
		k.foe('snowBeast', x(16000), { range: 320, hp: 1000 });
		k.foe('snowBeast', x(16700), { range: 260, hp: 1000 });
		k.foe('snowBeast', x(17500), { range: 300, hp: 1200, name: 'The Old Bull' });
		scatter(x(15200), x(21000), 340, ['boulder-snow0'], 50, 120, 1831);
		k.junction(x(20100), [{ label: 'The J2 Ice-Shelter', way: 'North & South', to: 'J2_col', point: 1 }], { snowy: true });
		void W; void F;
	});
})(typeof window !== 'undefined' ? window : globalThis);
