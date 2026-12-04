/* J5–K5 — The Shrine Road (488000 – 510000; walking right = east). Cinder Ridge, row 5.
   East from the shrine at J5 (on the King's North Road, press L there) down through high farmland: the shrine meadow,
   the pinewood, the hunters' lodge at Hartsfall, and the open hill country above EmberFall down to the K5
   crossroads. Runs straight on into Kettleford (K5–L5). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, grove, scatter, smoke } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 488000;
		const x = (u) => X + u;
		k.region('shrineroad', X, 'The Shrine Road', 'J5 — K5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1100, B - 600, { openEnd: true });
		G([
			[620, -1100], [1800, -1100], [2800, -1040], [4200, -980],
			[5600, -900], [7000, -860], [8400, -800], [9600, -780],
			[10800, -740], [12400, -700], [14000, -680], [15600, -660],
			[17000, -630], [18400, -610], [19200, -600], [21380, -600], [22000, -600]
		]);
		E.rough(x(2000), x(18000), 20, 2401);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(0), x(4200), M.meadow);
		E.material(x(4200), x(6000), M.meadow);
		E.material(x(6000), x(10000), M.meadow);
		E.zone(x(0), x(22000), 'farm', 0, 0);
		// Cinder Ridge behind the whole of row 5 (one chain for the row: the cone stands just north-east of N5, x 576000)
		C.volcano(k, 576000, B - 1400, { reach: 100000, span: 16000, big: 0.55, peak: 2200 });

		/* ------------------------------------------------------------ J5: the shrine */
		district(x(600), 'Below the Shrine');
		k.junction(x(640), [{ label: 'The North Road Shrine', way: 'North & South', to: 'J5_pass', point: -1 }]);
		grove(x(700), x(4200), 260, ['pine0', 'pine1', 'spruce1'], 420, 560, 2411, { layer: 'back' });
		scatter(x(800), x(4200), 260, ['stump0', 'log0'], 60, 110, 2412);
		k.lore(x(1600), 'the milestone', 'The Shrine Road', ['A milestone half in grass: "EAST · HARTSFALL · KETTLEFORD · THE RIDGE". The road goes down through the hill farms.']);

		/* ------------------------------------------------------------ the pinewood */
		district(x(4200), 'The Pinewood');
		grove(x(4200), x(10200), 190, ['pine0', 'pine1', 'pine2', 'spruce0'], 440, 600, 2421, { layer: 'back' });
		grove(x(4600), x(9800), 420, ['pine1', 'spruce1'], 400, 520, 2422);
		scatter(x(4200), x(10200), 200, ['fern0', 'fern1', 'bush2', 'stump0'], 50, 110, 2423);
		for (const u of [5600, 8600]) W.slimes.push({ x: x(u), w: 60, h: 46 });

		/* ------------------------------------------------------------ Hartsfall lodge */
		district(x(7000), 'Hartsfall');
		house(x(7400), { w: 520, floors: 2, roof: 'slate', wall: 'logs', chimney: [0.25], lit: 0.8, seed: 2431, lanterns: true }, { id: 'hartsfall', label: 'Hartsfall Lodge', room: 'hartsfall', kind: 'lodge' });
		smoke(x(7400) + 130, E.surf(x(7660)) - 560);
		road('wagon', x(8200), 150);
		lamp(x(7300));
		k.npc({ id: 'hartsfall_hunter', name: 'Corran of Hartsfall', x: x(7700), room: 'hartsfall', floor: 0, minX: x(7600), maxX: x(7850), icon: '🏹', sprite: 'forest-ranger',
			getDialogue() { return k.talk('Corran of Hartsfall', '🏹', ['Deer come down from the North Road woods to graze here. When the smoke blows off the ridge they go back up.', 'East is Kettleford. Kind folk. Their honey tastes of the fire, these days.']); } });
		k.loot('lodge-trophy', x(7600), 'Behind the antler rack, a hunter’s cache: dried meat and a cooling draught kept for the summer runs.', 'cool_draught', { room: 'hartsfall', y: E.surf(x(7590)), extra: ['ember_rations'], where: 'the cache' });

		/* ------------------------------------------------------------ the high pastures, K5 */
		district(x(10400), 'The High Pastures');
		grove(x(10400), x(19000), 620, ['oak0', 'birch0', 'oak2'], 340, 440, 2441, { layer: 'back' });
		scatter(x(10400), x(19600), 180, ['bush0', 'flowers-white', 'flowers-gold', 'bush-flower1'], 40, 90, 2442);
		k.lore(x(14200), 'the view', 'Above EmberFall', ['From the high pastures you can see EmberFall’s castle crag to the south-west, and to the east a long grey smudge where the burn begins. Above it, always, the mountain’s smoke.']);
		W.walkers.push({ x: x(15000), minX: x(13000), maxX: x(17800), speed: 0.3, sprite: 'forest-ranger', name: 'Shepherd' });
		for (const u of [12600, 16800]) W.slimes.push({ x: x(u), w: 60, h: 46 });
		district(x(19200), 'The K5 Crossroads');
		k.junction(x(20000), [{ label: 'The Gate Lane', way: 'South', to: 'Kc_n', point: -1 }, { label: 'The Uplands Lane', way: 'North', to: 'Kc_up', point: 1 }]);
		road('sign', x(20600), 230);
		void bld; void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
