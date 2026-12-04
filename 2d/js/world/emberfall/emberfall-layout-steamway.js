/* L5–L4 — The Steamway (690000 – 712000; walking right = north). Column L, rows 5 → 4.
   Straight on from the Orchard Climb past the L5 crossroads: the last orchards, then up a wooded valley that gets warmer as it
   climbs — warm brooks, ferns, a white fog that thickens as you climb — past the bathhouse road-shrine and
   the first geysers, to L4 above Steamhollow (the Steamwood). One of the village's three choked springs is here. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, lamp, district, grove, scatter, F } = k;
		const C = global.EmberfallCinder;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 690000;
		const x = (u) => X + u;
		k.region('steamway', X, 'The Steamway', 'L5 — L4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 500, B - 1300, { openStart: true, openEnd: true });
		G([
			[0, -500], [1600, -520], [3000, -580], [4400, -640],     // the last orchards
			[5600, -700], [6800, -760], [8000, -820],                // the warm brooks
			[9200, -900], [10400, -960], [11600, -1000],             // the fern valley
			[12800, -1060], [14000, -1120], [15200, -1160],          // the shrine
			[16400, -1200], [17600, -1240], [18800, -1280],          // the geyser shelf
			[19400, -1300], [21380, -1300]
		]);
		E.rough(x(1800), x(18400), 18, 3501);
		C.stream(k, X, 6200, 240, 70, { bridge: true, hot: true, flow: 1.4 });
		C.stream(k, X, 10800, 200, 60, { hot: true, flow: 1 });
		E.material(x(0), x(22000), M.meadow);
		E.material(x(14600), x(22000), M.rock);
		E.material(x(16000), x(22000), M.meadow);
		E.zone(x(0), x(5400), 'farm', 0, 0);
		E.zone(x(5400), x(22000), 'pine', 0, 0);
		k.smog(x(9000), x(22000), 0.45, { steam: true });
		global.EmberfallMountains.range(W, { xa: x(20000), ya: B - 4300, reach: 24000, px: 0.28, seed: 351, haze: 0.3, h0: 0.38, hs: 0.6, tone: [130, 142, 160],
			peaks: [[-9000, 480, 1500, 1500], [-5000, 640, 1400, 1500], [-1000, 760, 1500, 1400], [3000, 700, 1500, 1500], [7000, 600, 1500, 1500]] });

		/* ------------------------------------------------------------ the last orchards */
		district(x(600), 'The Last Orchards');
		grove(x(-900), x(5000), 300, ['apple0', 'apple1', 'oak0'], 300, 400, 3511, { layer: 'back' });
		scatter(x(-900), x(5400), 160, ['bush0', 'bush-flower0', 'flowers-white'], 40, 90, 3512);
		for (const u of [1800, 3400]) road('crates', x(u), 90);

		/* ------------------------------------------------------------ the warm brooks */
		district(x(5400), 'The Warm Brooks');
		grove(x(5400), x(16000), 360, ['birch0', 'birch1', 'pine1', 'spruce0'], 380, 520, 3521, { layer: 'back' });
		scatter(x(5400), x(16000), 170, ['fern0', 'fern1', 'bush2', 'reeds0'], 50, 110, 3522);
		k.lore(x(6000), 'the brook', 'A warm brook', ['The water is warm to the touch, and the stones under it are crusted white. Somewhere up the valley the ground is hot.']);
		W.slimes.push({ x: x(8600), w: 60, h: 46 });
		k.foe('thornWolf', x(9800), { range: 260, hp: 520, name: 'Fog Wolf' });

		/* ------------------------------------------------------------ the shrine */
		district(x(12600), 'The Road-Shrine');
		bld('shelter', x(13200), { w: 280, h: 160, seed: 3531 }, { key: 'sw-shrine' });
		lamp(x(13100)); lamp(x(13600));
		k.lore(x(13400), 'the shrine', 'The bathers’ shrine', ['A roofed shrine with a basin of steaming water and a ladle. Travellers going up to Steamhollow wash their hands here. The ladle is chained on.', 'Painted on the beam: "THE MOUNTAIN IS WARM BECAUSE IT IS ANGRY. BATHE, BUT DO NOT LINGER."']);
		// the first of Steamhollow's choked springs (the bathkeeper's task, emberfall-layout-thaw.js)
		C.steam(k, x(14300), x(14500), E.surf(x(14400)));
		k.use(x(14400), 'a choked spring', (p, api) => { api.setFlag('steam_spring1'); api.say([{ name: 'The spring', icon: '♨️', text: 'You kick the plug of rubble loose with your heel. Water bubbles up, then steam, then a hiss like a kettle.' }]); },
			{ verb: 'clear', when: () => !F.flag('steam_spring1') && F.flag('task_steam_springs') });

		/* ------------------------------------------------------------ the geyser shelf, L4 */
		district(x(15800), 'The Geyser Shelf');
		scatter(x(15800), x(21300), 260, ['rock2', 'boulder1', 'fern1'], 50, 120, 3541);
		C.steam(k, x(15800), x(21300), () => E.surf(x(18000)) + 10);
		if (FF && FF.spout) {
			FF.spout(W, { x: x(17000), y: E.surf(x(17000)), p: 6, o: 0.5, h: 260, w: 56, water: true });
			FF.spout(W, { x: x(18300), y: E.surf(x(18300)), p: 7.5, o: 3.2, h: 320, w: 60, water: true });
		}
		k.foe('mossWraith', x(17700), { range: 260, hp: 360, name: 'Steam Wraith' });
		k.junction(x(20100), [{ label: 'The L4 Crossroads (Steamwood · Scald Road)', way: 'East & West', to: 'L4_row', point: 1 }]);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
