/* K5–K4 — The Uplands Lane (622000 – 644000; walking right = north). Column K, rows 5 → 4.
   Straight on from the Gate Lane past the K5 crossroads: the last hill farms, a long climb through upland pasture
   and juniper, the shepherds' waystation at Highfold, the upper woods and the high farmland at K4, in sight of the
   Frostmere cliffs. Gentle. Ends at the K4 crossroads (the Rangeside west, the Steamwood east). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, grove, scatter, smoke } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 622000;
		const x = (u) => X + u;
		k.region('uplandslane', X, 'The Uplands Lane', 'K5 — K4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 600, B - 1700, { openStart: true, openEnd: true });
		G([
			[0, -600], [1200, -620], [2400, -680], [3600, -760],
			[5000, -820], [6400, -900],                       // the upper farms
			[7600, -1000], [8800, -1080], [10000, -1160],     // the pasture climb
			[11000, -1220], [12600, -1240],                   // Highfold
			[13600, -1320], [14800, -1420], [16000, -1500],   // the upper woods
			[17200, -1580], [18400, -1650], [19400, -1700], [21380, -1700]
		]);
		E.rough(x(1600), x(10600), 18, 3401);
		E.rough(x(13000), x(19000), 22, 3402);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(9000), x(13000), M.meadow);
		E.material(x(13000), x(15200), M.meadow);
		E.material(x(15200), x(22000), M.meadow);
		E.material(x(11000), x(12700), M.dirt);
		E.zone(x(0), x(7000), 'farm', 0, 0);
		E.zone(x(7000), x(16000), 'pine', 0, 0);
		E.zone(x(16000), x(22000), 'farm', 0, 0);
		// the Frostmere Range ahead (north), filling more of the sky the higher you go
		global.EmberfallMountains.range(W, { xa: x(20000), ya: B - 4600, reach: 26000, px: 0.3, seed: 341, haze: 0.18, h0: 0.4, hs: 0.7, tone: [126, 140, 164],
			peaks: [[-9000, 520, 1500, 1500], [-5000, 700, 1400, 1500], [-1000, 820, 1500, 1400], [3000, 760, 1500, 1500], [7000, 640, 1500, 1500]] });

		/* ------------------------------------------------------------ the upper farms */
		district(x(600), 'The Upper Farms');
		grove(x(-800), x(7000), 380, ['oak0', 'oak1', 'birch0', 'apple0'], 320, 440, 3411, { layer: 'back' });
		scatter(x(-800), x(7000), 160, ['bush0', 'bush1', 'flowers-white', 'flowers-gold'], 40, 90, 3412);
		house(x(3200), { w: 420, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], seed: 3413 }, { id: 'upfarm', label: 'Upland farm', room: 'upfarm', kind: 'farm' });
		smoke(x(3200) + 126, E.surf(x(3400)) - 480);
		for (let u = 4200; u < 6200; u += 205) road('fence', x(u + 100), 120, { sink: 4 });
		road('hay', x(4600), 110);
		W.walkers.push({ x: x(3600), minX: x(2800), maxX: x(5600), speed: 0.3, sprite: 'forest-ranger', name: 'Farmer' });

		/* ------------------------------------------------------------ the pasture climb */
		district(x(7000), 'The High Pasture');
		grove(x(7000), x(13600), 520, ['pine0', 'pine1', 'spruce0', 'birch1'], 400, 540, 3421, { layer: 'back' });
		scatter(x(7000), x(13600), 220, ['bush2', 'fern0', 'rock3', 'fern0'], 50, 110, 3422);
		for (const u of [8200, 9600]) W.slimes.push({ x: x(u), w: 60, h: 46 });
		k.lore(x(8000), 'the cairn', 'A shepherds’ cairn', ['A cairn with a crook laid on top. The sheep are driven up here in summer and down again in winter.', 'Someone has added a stone painted red: "RANGE CLOSED. NO FLOCKS PAST THE K4 WOODS."']);

		/* ------------------------------------------------------------ Highfold */
		district(x(11000), 'Highfold');
		house(x(11500), { w: 480, floors: 1, fh: 230, roof: 'slate', wall: 'logs', chimney: [0.7], lit: 0.8, seed: 3431, lanterns: true, sign: { side: 1, icon: 'mug' } },
			{ id: 'highfold', label: 'Highfold Waystation', room: 'highfold', kind: 'lodge' });
		smoke(x(11500) + 336, E.surf(x(11800)) - 360);
		lamp(x(11400)); lamp(x(12300));
		road('wagon', x(12500), 150);
		k.campfire(x(12150), E.surf(x(12150)), 'warm');
		k.npc({ id: 'highfold_keeper', name: 'Marta of Highfold', x: x(11800), room: 'highfold', floor: 0, minX: x(11700), maxX: x(11950), icon: '🐑', sprite: 'inn-keeper', hubShop: 'eastfold',
			getDialogue() { return k.talk('Marta of Highfold', '🐑', ['Last roof before the high farms. North it’s woods, then the snow and the cliffs; east it’s the Steamwood, where the ground steams.', 'The Steamhollow folk come up for wool and go down with blisters. Every year.']); } });
		k.loot('highfold-loft', x(11650), 'In the hay loft, a shepherd’s winter pack: a Warming Draught and a twist of dried meat.', 'frost_draught', { room: 'highfold', y: E.surf(x(11640)), extra: ['ember_rations'], where: 'the pack' });

		/* ------------------------------------------------------------ the upper woods, K4 */
		district(x(13600), 'The Upper Woods');
		grove(x(13600), x(16800), 460, ['pine0', 'spruce0', 'pine0', 'spruce1'], 380, 520, 3441, { layer: 'back' });
		scatter(x(13600), x(21300), 280, ['boulder1', 'fern0', 'fern1', 'birch0'], 50, 130, 3442);
		k.foe('thornWolf', x(15400), { range: 300, hp: 900 });
		k.foe('banditSlinger', x(17600), { range: 120, detect: 760, hp: 300 });
		district(x(18800), 'The K4 Uplands');
		bld('marker', x(19300), { w: 110, h: 190, seed: 3443, post: { x: 55, h: 170, w: 52 } }, { key: 'ul-mark' });
		k.lore(x(19360), 'the waymark', 'The K4 waymark', ['Three arms: "SOUTH — HIGHFOLD · THE GATE LANE", "WEST — THE RANGESIDE · J4", "EAST — THE STEAMWOOD · STEAMHOLLOW". Above them, the cliffs of the Frostmere Range, and no arm at all.']);
		k.junction(x(20100), [{ label: 'The K4 Crossroads (Rangeside · Steamwood)', way: 'East & West', to: 'K4_row', point: 1 }]);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
