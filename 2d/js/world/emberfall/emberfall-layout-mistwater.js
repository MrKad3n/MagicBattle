/* L4–L3 — The Mistwater Gorge (712000 – 734000; walking right = north). Column L, rows 4 → 3. A DEAD END.
   Straight on from the Steamway past the L4 crossroads (Steamhollow), up the warm river that feeds the Steamwood: hot
   brooks and steam, ferns in the woods, a geyser shelf, then the gorge narrowing into the range until the
   river comes roaring out from under the snout of a glacier — hot water under cold ice — and the gorge ends at a wall. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, grove, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 712000;
		const x = (u) => X + u;
		k.region('mistwater', X, 'The Mistwater Gorge', 'L4 — L3', { openStart: true });

		const P = [
			[0, -1300], [1400, -1300], [2600, -1360], [3800, -1440],      // the warm run
			[5200, -1520], [6600, -1580], [7800, -1640],                  // the fern hollow
			[9000, -1720], [10200, -1780], [11600, -1820],                // the geyser shelf
			[12800, -1900], [14000, -1980], [15200, -2040],               // the narrows
			[16400, -2120], [17600, -2180], [18600, -2220], [19600, -2240] // the glacier snout
		];
		let u = 19600, y = -2240;
		const faces = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		climb(1000, 3601);                                // the glacier's face
		const G = C.G(k, X);
		G(P);
		k.ends(X, B - 1300, B + y, { openStart: true, openEnd: true });
		E.rough(x(1400), x(8000), 16, 3611);
		E.rough(x(12600), x(19400), 24, 3612);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(8600), x(12000), M.rock);
		E.material(x(12600), x(15000), M.cold);
		E.material(x(15000), x(19400), M.frost);
		E.material(x(19400), x(22000), M.ice);
		k.cold(x(16000), x(22000), 0.25, 2000);
		E.rockBody(x(12000), x(22000));
		k.slip(x(19400), x(22000));
		E.zone(x(0), x(11000), 'pine', 0, 0.1);
		E.zone(x(11000), x(15000), 'pine', 0.1, 0.5);
		E.zone(x(15000), x(22000), 'peak', 0.6, 0.85);
		k.smog(x(0), x(19000), 0.5, { steam: true });
		W.plans = W.plans || {};
		W.plans.mistwater = { X, faces };

		MT.range(W, { xa: x(19000), ya: B - 5400, reach: 30000, px: 0.42, seed: 3621, haze: 0.08, hs: 0.8,
			peaks: [[-8000, 520, 900, 900], [-4600, 700, 900, 800], [-1400, 880, 900, 800], [1800, 980, 900, 900], [5200, 760, 1000, 1000]] });
		MT.range(W, { xa: x(19000), ya: B - 5400, reach: 34000, px: 0.2, seed: 3623, haze: 0.3, h0: 0.42, hs: 0.75, tone: [126, 140, 164],
			peaks: [[-8000, 520, 1600, 1400], [-4000, 700, 1500, 1300], [0, 860, 1300, 1600], [4000, 720, 1400, 1300]] });
		MT.massif(W, E, { x0: x(18800), x1: x(22600), seed: 3625, peaks: [[x(faces[0].u1 + 300), 900, 900, 900]] });
		MT.crags(W, E, x(faces[0].u0), x(faces[0].u1), { seed: 3630, side: 1 });

		/* ------------------------------------------------------------ the warm run */
		district(x(600), 'The Warm Run');
		C.stream(k, X, 2200, 260, 70, { hot: true, flow: 0.6 });
		C.stream(k, X, 4600, 300, 80, { hot: true, flow: 0.7 });
		C.steam(k, x(1600), x(5400), () => E.surf(x(3400)) + 20);
		grove(x(-800), x(8400), 440, ['birch0', 'birch1', 'pine1', 'spruce0'], 360, 500, 3641, { layer: 'back' });
		scatter(x(-800), x(8400), 170, ['fern0', 'fern1', 'reeds0', 'bush2'], 50, 110, 3642);
		k.lore(x(1000), 'the river', 'The Mistwater', ['The river that warms Steamhollow comes down this gorge already hot. Ferns line it all the way up into the snow.', 'Odile’s bathers say it is born under the ice. They say it the way people say things they have never been to see.']);
		k.foe('thornWolf', x(3400), { range: 260, hp: 600, name: 'Fog Wolf' });

		/* ------------------------------------------------------------ the fern hollow */
		district(x(5200), 'The Fern Hollow');
		C.stream(k, X, 7000, 360, 90, { hot: true, flow: 0.4 });
		bld('marker', x(6100), { w: 90, h: 140, seed: 3651, stones: [{ x: 45, w: 44, h: 120, lean: -0.04, glyph: 'ᛚ' }] }, { key: 'mw-stone' });
		k.lore(x(6200), 'the stone', 'A bathers’ stone', ['A standing stone carved with the rune of water and rubbed smooth on one side, where generations of bathers have leaned on it.']);
		k.loot('mw-pool', x(7700), 'At the bottom of the warm pool, a pouch somebody dropped and never fished out: Spring Salts and a coin purse gone green.', 'spring_salts', { extra: ['spring_salts', 'ember_crystal'], where: 'the pool' });

		/* ------------------------------------------------------------ the geyser shelf */
		district(x(8800), 'The Geyser Shelf');
		scatter(x(8800), x(12000), 260, ['rock2', 'boulder1'], 50, 120, 3661);
		if (FF && FF.spout) {
			FF.spout(W, { x: x(9500), y: E.surf(x(9500)), p: 5.0, o: 0.8, h: 320, w: 60, water: true });
			FF.spout(W, { x: x(10600), y: E.surf(x(10600)), p: 6.2, o: 3.0, h: 380, w: 66, water: true });
			FF.spout(W, { x: x(11400), y: E.surf(x(11400)), p: 4.4, o: 1.6, h: 260, w: 54, water: true });
		}
		k.foe('mossWraith', x(11000), { range: 260, hp: 460, name: 'Steam Wraith' });

		/* ------------------------------------------------------------ the narrows */
		district(x(12400), 'The Narrows');
		grove(x(12400), x(16600), 560, ['pine-frost0', 'pine-frost1', 'spruce-snow0'], 360, 500, 3671, { layer: 'back' });
		scatter(x(12400), x(18800), 240, ['boulder-snow0', 'ice0', 'dead-snow0'], 50, 120, 3672);
		C.stream(k, X, 14400, 240, 70, { hot: true, flow: 1 });
		C.steam(k, x(13600), x(15400), () => E.surf(x(14400)) + 20);
		k.foe('cryoMage', x(16200), { range: 220, hp: 520 });
		k.foe('iceArcher', x(13200), { range: 120, detect: 760, hp: 360 });

		/* ------------------------------------------------------------ the glacier snout */
		district(x(17400), 'The Glacier Snout');
		C.stream(k, X, 18600, 360, 90, { hot: true, flow: 1.2 });
		C.steam(k, x(17800), x(19600), () => E.surf(x(18600)) + 10);
		k.smog(x(17800), x(20400), 0.7, { steam: true });
		k.fall(x(faces[0].u0 + 120), B + faces[0].hi + 120, B + faces[0].lo, 90, { frozen: true });
		k.clearProps([x(faces[0].u0)], 320);
		k.lore(x(17600), 'the snout', 'The glacier snout', ['The gorge ends at a wall of blue ice, the snout of a glacier pouring off the range. Out from under it, through a black arch, the river comes boiling — hot water from under cold ice, wrapped in its own steam.', 'There is no way on. Up there is only the glacier, and above it the range.']);
		k.foe('glacierSentinel', x(18900), { range: 260, hp: 1300, name: 'The Snout Warden' });
		k.loot('mw-arch', x(19200), 'Wedged in the ice by the arch, washed down from somewhere up on the glacier: a climber’s pack, the leather boiled stiff. Inside, a Warming Draught and a chip of blue ice that will not melt.', 'frost_draught', { extra: ['rime_heart'], where: 'the pack' });
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
