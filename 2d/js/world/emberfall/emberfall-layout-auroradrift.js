/* I2–I1 — The Aurora Drift (344000 – 366000; walking right = north). Beyond the range.
   North from the I2 snow camp across a sea of wind-carved drifts under the aurora, to the edge of the world at I1.
   A village lies buried to its rooftops (Hearthless), a frozen bell-tower still stands, and things move in the snow.
   Cold everywhere, fires few. Runs straight on from the Frostmere Wall (no transition); closed at I1. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, dress, plat, district, scatter, grove, F } = k;
		const X = 344000;
		const x = (u) => X + u;
		k.region('auroradrift', X, 'The Aurora Drift', 'I2 — I1', { openStart: true });

		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2400, B - 2300, { openStart: true });
		G([
			[620, -2392], [1600, -2398],
			// the drifts: long swells of wind-packed snow
			[2400, -2487], [3200, -2416], [4000, -2505], [4800, -2415], [5600, -2504],
			// Hearthless: the buried village, a hollow among the drifts
			[6200, -2435], [9400, -2392],
			// the bell-tower rise
			[10000, -2464], [11600, -2462],
			// the shard field
			[12400, -2391], [13200, -2460], [14000, -2389], [15600, -2407],
			// the whiteout flats and I1
			[16400, -2376], [21380, -2308]
		]);
		E.rough(x(620), x(6000), 34, 1601);
		E.rough(x(12200), x(16000), 30, 1602);
		E.material(x(0), x(22000), M.deep);
		E.material(x(12200), x(15800), M.ice);
		E.zone(x(0), x(22000), 'glacial', 1, 1);
		// distant ranges (drawn-only sky)
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3000, reach: 18000, px: 0.2, seed: 157, haze: 0.3, h0: 0.38, tone: [126, 140, 164],
			peaks: [[-8000, 560, 1500, 1500], [-4000, 700, 1500, 1400], [0, 640, 1500, 1500], [4000, 740, 1400, 1500], [8000, 600, 1500, 1500]] });
		k.wind(x(620), x(6000), 0.6);
		k.wind(x(16000), x(21400), 0.85);
		k.cold(x(0), x(22000), 0.6);
		k.blizzard(x(0), x(22000), 1);

		/* ------------------------------------------------------------ the drifts */
		district(x(600), 'The Drifts');
		scatter(x(620), x(6000), 320, ['boulder-snow0', 'ice0'], 50, 120, 1611);
		k.foe('frostMantis', x(3200), { range: 280, hp: 480 });
		k.foe('frostWraith', x(5000), { range: 280, hp: 340 });

		/* ------------------------------------------------------------ Hearthless */
		district(x(6200), 'Hearthless');
		const roofs = [[6500, 1611], [7400, 1612], [8300, 1613], [9000, 1614]];
		for (const [u, s] of roofs) bld('ruin', x(u), { w: 340 + (s % 3) * 60, h: 90 + (s % 2) * 30, seed: s, snow: true }, { key: 'ad-roof' + s, y: E.surf(x(u + 180)) + 40 });
		k.lore(x(6800), 'the rooftops', 'Hearthless', [
			'Rooftops, poking out of the snow like stepping stones. A whole village, buried to the eaves. No smoke from any chimney.',
			'A sign on a gable, the paint flaked: "HEARTH-HALL · ALL WELCOME BY THE FIRE". The fire went out a long time ago.'
		]);
		const hall = k.cave({ mouth: x(8000), x: x(7600), w: 1300, h: 260, name: 'the buried hearth-hall', snowy: true, cold: true, wall: 'stone', exitAt: 'L', mouthW: 120, mouthH: 140 });
		dress('hearth', x(8300), 150, { y: hall.floor, layer: 'cave' });
		k.campfire(x(8400), hall.floor);
		dress('feast', x(8650), 120, { y: hall.floor, layer: 'cave' });
		k.lore(x(8200), 'the hearth-hall', 'The hearth-hall', [
			'Long tables set for a feast nobody ate, under a ceiling of packed snow. The great hearth has been lit again — recently — by someone who left no footprints.',
			'Carved over it: "WHILE THE FIRE BURNS, THE LIGHTS CANNOT TAKE US."'
		], { y: hall.floor, icon: '🔥' });
		k.loot('hall-chest', x(8800), 'The village’s winter store, sealed in wax: dried meat, a jar of honey-mead, and a lamp of aurora glass.', 'aurora_glass', { y: hall.floor, extra: ['frost_draught', 'ember_rations'], where: 'the winter store', icon: '📦' });
		k.foe('snowboundMimic', x(9100), { y: hall.floor, cave: true, range: 40, name: 'A suspicious chest', hp: 900 });

		/* ------------------------------------------------------------ the bell-tower */
		district(x(10000), 'The Frozen Bell');
		const tg = Math.round(E.surf(x(10800)) + 30);
		bld('tower', x(10700), { w: 200, h: 420, roof: 'crenel', seed: 1621, windows: false, snow: true }, { key: 'ad-bell', y: tg });
		plat(x(10690), tg - 426, 220, 30, { thin: true });
		for (const [u, h] of [[10600, 120], [10520, 240], [10600, 360]]) k.ledge(x(u), tg - 30 - h, 80, 'stone');
		k.use(x(10800), 'the frozen bell', (p, api) => {
			api.setFlag('hearthless_bell');
			api.say([{ name: 'The bell', icon: '🔔', text: 'You strike the frozen bell with your fist. It gives one dull note — and far to the north, faint, another bell answers.' }]);
		}, { y: tg - 426, verb: 'ring' });
		k.foe('iceArcher', x(11300), { range: 120, detect: 800, hp: 300 });

		/* ------------------------------------------------------------ the shard field */
		district(x(12200), 'The Shard Field');
		for (let u = 12400, i = 0; u < 15600; u += 260 + (i * 97) % 200, i++) bush(i % 2 ? 'ice1' : 'ice0', x(u), 140 + (i * 53) % 160, { layer: i % 3 ? 'mid' : 'back' });
		k.foe('crystalScarab', x(13200), { range: 300, hp: 700 });
		k.foe('crystalScarab', x(14600), { range: 260, hp: 700 });
		k.loot('shard-core', x(14100), 'At the centre of the shard field, one spike of ice glows from inside. It comes away in your hand, warm as a heartbeat.', 'aurora_glass', { where: 'the glowing shard', hidden: true, reveal: () => F.flag('hearthless_bell'), icon: '🌌' });

		/* ------------------------------------------------------------ I1: the whiteout */
		district(x(16200), 'The Whiteout');
		k.foe('frostWraith', x(17400), { range: 300, hp: 360 });
		k.foe('snowBeast', x(18800), { range: 300, hp: 1000 });
		k.junction(x(20100), [{ label: 'The Pale Rim', way: 'East', to: 'I1_rim', point: 1 }], { snowy: true });
		k.lore(x(20700), 'the end of the drift', 'The edge of the world', ['North, the snow simply stops — a line of blue sky where the land should be. The Pale Rim runs east along it.']);
		grove(x(16200), x(21000), 1200, ['dead-snow0'], 220, 320, 1631, { layer: 'back' });
		void road; void W;
	});
})(typeof window !== 'undefined' ? window : globalThis);
