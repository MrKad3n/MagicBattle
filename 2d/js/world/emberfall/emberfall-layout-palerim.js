/* I1–J1 — The Pale Rim (464000 – 486000; walking right = east). Beyond the range — the far north edge.
   The top of the world: an ice shelf running east along the end of the land, with nothing beyond it but sky and the
   aurora. The strongest things in Frostmere live here. A wind that never drops, cracked ice over nothing, the Rimekeep
   ruin and its warden, and V.'s last cairn. Joins the Aurora Drift (I1) to the Lights' Edge (J1). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, scatter, F } = k;
		const X = 464000;
		const x = (u) => X + u;
		k.region('palerim', X, 'The Pale Rim', 'I1 — J1');

		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2300, B - 2400);
		G([
			[620, -2300], [2600, -2320],
			// the cracked shelf: plates of ice, some sunk
			[3000, -2300], [3400, -2340], [3800, -2280], [4200, -2360], [4600, -2300], [6200, -2320],
			// Rimekeep
			[6800, -2400], [10400, -2420],
			// the long rim
			[11000, -2360], [15400, -2380],
			// the cairn and J1
			[16000, -2420], [21380, -2400]
		]);
		E.rough(x(2800), x(6200), 34, 1901);
		E.rough(x(11000), x(15400), 18, 1902);
		E.material(x(0), x(22000), M.deep);
		E.material(x(2800), x(6200), M.ice);      // the cracked shelf: bare, wind-scoured ice
		E.material(x(6800), x(10400), M.deep);
		E.rockBody(x(6800), x(10400));
		E.zone(x(0), x(22000), 'glacial', 1, 1);
		// distant ranges (drawn-only sky)
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3000, reach: 18000, px: 0.2, seed: 151, haze: 0.3, h0: 0.38, tone: [126, 140, 164],
			peaks: [[-8000, 560, 1500, 1500], [-4000, 700, 1500, 1400], [0, 640, 1500, 1500], [4000, 740, 1400, 1500], [8000, 600, 1500, 1500]] });
		k.wind(x(0), x(22000), 0.9);
		k.cold(x(0), x(22000), 0.75);
		k.blizzard(x(0), x(22000), 1);
		k.gale(x(2800), x(6200), 1.2);

		/* ------------------------------------------------------------ I1 */
		district(x(600), 'The End of the Land');
		k.junction(x(640), [{ label: 'The Aurora Drift', way: 'South', to: 'I1_drift', point: -1 }], { snowy: true });
		k.lore(x(1600), 'the edge', 'The Pale Rim', [
			'The ice runs to a sharp white edge, and past it there is nothing: no land, no sea, just the sky going down and down, and the lights moving in it.',
			'The wind comes up over the edge from below, and it is very cold.'
		]);
		for (const u of [1200, 2200]) bush('ice1', x(u), 200, { layer: 'back' });

		/* ------------------------------------------------------------ the cracked shelf */
		district(x(2800), 'The Cracked Shelf');
		for (let u = 3000, i = 0; u < 6200; u += 300 + (i * 89) % 200, i++) bush(i % 2 ? 'ice0' : x(u), 90 + (i * 41) % 90);
		k.foe('frostMantis', x(3600), { range: 280, hp: 560 });
		k.foe('frostMantis', x(5200), { range: 280, hp: 560 });
		k.foe('iceArcher', x(5800), { range: 120, detect: 820, hp: 340 });

		/* ------------------------------------------------------------ Rimekeep */
		district(x(6800), 'Rimekeep');
		bld('ruinGate', x(7000), { w: 460, h: 380, seed: 1911, snow: true }, { key: 'pr-gate' });
		bld('ruin', x(7700), { w: 1100, h: 300, seed: 1912, snow: true, windows: [[0.25, 0.5, 40, 70], [0.75, 0.5, 40, 70]] }, { key: 'pr-keep' });
		bld('tower', x(9100), { w: 260, h: 520, roof: 'crenel', seed: 1913, windows: false, snow: true }, { key: 'pr-tower' });
		k.campfire(x(8500), E.surf(x(8500)));
		k.lore(x(7230), 'the keep gate', 'Rimekeep', [
			'The northernmost wall anyone ever built. The gate is carved with the same crown as the kings’ stair — and with a line of figures walking north, up into the sky.',
			'"HERE THE SEVENTH KING KEPT THE WATCH, AND FROM HERE HE WENT ON."'
		]);
		k.foe('glacierSentinel', x(9600), { range: 240, hp: 2800, name: 'The Rimekeep Warden' });
		k.foe('cryoMage', x(8100), { range: 160, hp: 340 });
		k.loot('rimekeep-vault', x(9800), 'Behind the Warden, in the tower’s frozen vault: the seventh king’s circlet — plain silver, set with a single stone that holds the aurora inside it.', 'aurora_glass',
			{ extra: ['aurora_glass', 'crest_ice', 'frost_draught'], where: 'the frozen vault', icon: '👑' });

		/* ------------------------------------------------------------ the long rim */
		district(x(11000), 'The Long Rim');
		scatter(x(11000), x(15400), 320, ['ice0', 'boulder-snow0'], 50, 120, 1921);
		k.foe('frostWraith', x(12000), { range: 300, hp: 380 });
		k.foe('snowBeast', x(13600), { range: 320, hp: 1200 });
		k.foe('frostWraith', x(14800), { range: 300, hp: 380 });

		/* ------------------------------------------------------------ V.'s cairn, J1 */
		district(x(16000), 'The Last Cairn');
		bld('marker', x(17000), { w: 120, h: 180, seed: 1931, snow: true, stones: [{ x: 60, w: 70, h: 150, lean: -0.05, glyph: 'ᚹ' }] }, { key: 'pr-vcairn' });
		k.lore(x(17060), 'a small cairn', 'V.’s cairn', [
			'A small cairn at the very edge, built carefully, stone by stone. On top, a stone cut with a single rune and the words: "I SAW THEM. THEY ARE NOT LIGHTS. TELL TAMSIN I WENT ON. — V."',
			'There are no footprints leading away. Only the edge, and the sky, and the lights moving slowly in it.'
		], { icon: '🪨' });
		k.junction(x(20100), [{ label: 'The Lights’ Edge', way: 'South', to: 'J1_edge', point: 1 }], { snowy: true });
		for (const u of [18400, 19200]) bush('ice1', x(u), 220, { layer: 'back' });
		void W; void F; void M;
	});
})(typeof window !== 'undefined' ? window : globalThis);
