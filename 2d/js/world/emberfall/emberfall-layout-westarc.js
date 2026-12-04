/* M5–M4 — The West Arc Road (758000 – 780000; walking right = north). Column M, rows 5 → 4.
   Straight on from the Burn Line past the M5 cairn, up the ash flank of the western volcano arc: charred scrub, then
   bare grey ash, steaming vents, old flows cooled into black steps, a live lava channel to bridge, and the arc's
   shoulder at M4. Hot all the way. Ends at the M4 crossroads (the Scald Road west, the Temple Arc east). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, road, district, scatter } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 758000;
		const x = (u) => X + u;
		k.region('westarc', X, 'The West Arc Road', 'M5 — M4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 900, B - 1900, { openStart: true, openEnd: true });
		G([
			[0, -900], [1400, -920], [2800, -980], [4000, -1060],     // the charred scrub
			[5200, -1160], [6400, -1240], [7600, -1320],               // the ash slope
			[8600, -1400], [9400, -1440], [10600, -1460],              // the cooled flows
			[11600, -1520], [12200, -1540], [13800, -1560],            // the lava channel
			[14800, -1640], [16000, -1720], [17200, -1800],
			[18400, -1860], [19400, -1900], [21380, -1900]
		]);
		E.rough(x(1600), x(11000), 20, 3601);
		E.rough(x(14400), x(19000), 22, 3602);
		C.lavaPool(k, X, 12700, 560, 140, { bridge: true, flow: 10 });
		E.material(x(0), x(22000), M.ash);
		E.material(x(0), x(3600), M.dry);
		for (const [a, b] of [[8400, 10800], [15000, 16400]]) E.material(x(a), x(b), M.basalt);
		E.rockBody(x(3000), x(21000));
		E.zone(x(0), x(4000), 'scorch', 0, 0);
		E.zone(x(4000), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.7);
		k.smog(x(5000), x(9000), 0.35);
		k.heat(x(3000), x(22000), 0.55, 1500);
		for (const u of [6100, 9900, 16900]) C.vent(k, X, u);
		global.EmberfallMountains.range(W, { xa: x(16000), ya: B - 4400, reach: 22000, px: 0.35, seed: 361, haze: 0.12, h0: 0.46, hs: 0.42, snow: false, tone: [70, 60, 58], hazeCol: '150,100,80',
			peaks: [[-8000, 420, 900, 900], [-5200, 560, 900, 900], [-2400, 680, 900, 800], [400, 600, 1000, 900], [3200, 520, 900, 1000], [6000, 440, 1000, 1000]] });

		district(x(600), 'Above the M5 Cairn');
		C.charGrove(k, x(-600), x(4400), 260, 300, 440, 3611, { layer: 'back' });
		C.charGrove(k, x(200), x(4000), 640, 280, 380, 3612);
		k.lore(x(2000), 'the arc', 'The West Arc', ['The ground rises ahead in a long grey arc, smoking along its whole length: the western rim of the old volcano, whose heart blew out long ago and left this curve of hills.']);
		k.foe('fireSprite', x(3600), { range: 240, hp: 200 });

		district(x(5000), 'The Ash Slope');
		scatter(x(5000), x(11000), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 3621, { char: true });
		k.foe('imp', x(7400), { range: 240, hp: 300 });

		district(x(8400), 'The Cooled Flows');
		k.lore(x(9100), 'the flows', 'Cooled flows', ['The lava came down here in tongues and set hard in ropes and folds, like black dough. Step where the rock is grey; where it is glossy, it is new.']);
		k.loot('flow-blister', x(10300), 'A blister in the cooled rock has split, and inside it a skin of glass has formed, banded red.', 'vent_glass', { where: 'the blister', icon: '🔥' });

		district(x(12000), 'The Channel');
		k.foe('cinderBeetle', x(14400), { range: 260, hp: 600 });

		district(x(15000), 'The Arc Shoulder');
		scatter(x(15000), x(21300), 320, ['rock3', 'boulder1'], 60, 150, 3631, { char: true });
		k.foe('emberMage', x(17800), { range: 200, hp: 340 });
		bld('marker', x(19200), { w: 100, h: 170, seed: 3632, stones: [{ x: 50, w: 50, h: 150, lean: 0.03, glyph: 'ᛗ' }] }, { key: 'wa-mark' });
		k.junction(x(20100), [{ label: 'The M4 Crossroads (Scald Road · Temple Arc)', way: 'East & West', to: 'M4_row', point: 1 }]);
		void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
