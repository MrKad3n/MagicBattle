/* I4–I3 — The Hollowpine Ascent (300000 – 322000; walking right = north).
   From the Highland Gate (I4) north up the long wooded flank of the Frostmere Range to the hunters' cairn at I3, where
   the cliffs begin. Green pinewood climbs for half the road, then frost takes over and the trees thin into dead snags and rock; a shepherds' summer camp lies abandoned; a hollow in
   the hill holds a wolf-den of snow beasts; and the last of the trees give way to the Range Foot shelf. The road runs
   straight on north (no transition) into the Frostmere Wall. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, dress, plat, district, grove, scatter, F, talk } = k;
		const X = 300000;
		const x = (u) => X + u;
		k.region('hollowpine', X, 'The Hollowpine Ascent', 'I4 — I3', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land */
		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 1300, B - 2600, { openStart: true, openEnd: true });
		G([
			[620, -1300], [1800, -1330], [2600, -1400],
			// up through the pines in long switchback shelves
			[3400, -1480], [4200, -1500], [5000, -1600], [5600, -1620],
			// the shepherds' meadow, a high flat
			[6000, -1700], [8200, -1720],
			// the climb past the hollow
			[8800, -1790], [9400, -1860], [10400, -1880],
			[11000, -1980], [11600, -2040], [12600, -2060],
			// the snag forest
			[13200, -2150], [14000, -2220], [15400, -2260],
			// the rock steps under the cliffs
			[15900, -2340], [16500, -2380], [17200, -2470], [18000, -2520],
			// I3: the hunters' cairn, the last flat before the Wall
			[18600, -2580], [19000, -2600], [21380, -2600]
		]);
		E.rough(x(620), x(5600), 18, 1101);
		E.rough(x(8800), x(12600), 22, 1102);
		E.rough(x(13200), x(18000), 26, 1103);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(6000), x(8200), M.meadow);
		E.material(x(9000), x(11500), M.cold);
		E.material(x(11500), x(13000), M.frost);
		E.material(x(13000), x(22000), M.snow);
		k.wind(x(14200), x(21300), 0.45);
		E.material(x(15800), x(16600), M.rock);
		E.rockBody(x(15800), x(18200));
		E.zone(x(0), x(9000), 'pine', 0, 0.1);
		E.zone(x(9000), x(13000), 'pine', 0.1, 0.5);
		E.zone(x(13000), x(22000), 'peak', 0.6, 1);
		// distant ranges (drawn-only sky)
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3000, reach: 18000, px: 0.2, seed: 167, haze: 0.3, h0: 0.38, tone: [126, 140, 164],
			peaks: [[-8000, 560, 1500, 1500], [-4000, 700, 1500, 1400], [0, 640, 1500, 1500], [4000, 740, 1400, 1500], [8000, 600, 1500, 1500]] });
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 2600, reach: 16000, px: 0.4, seed: 169, haze: 0.06, h0: 0.44,
			peaks: [[-8000, 460, 900, 900], [-5200, 600, 900, 800], [-2400, 520, 800, 900], [400, 680, 900, 800], [3200, 540, 800, 900], [6000, 640, 900, 900], [8800, 500, 900, 900]] });

		/* ------------------------------------------------------------ I4: the foot of the ascent */
		district(x(600), 'The Pinegate');
		// the forest runs on unbroken from the Pineward's high shelf (the I4 crossroads) into the ascent
		E.material(x(-1600), x(600), M.meadow);
		grove(x(-1700), x(6000), 170, ['pine0', 'spruce0', 'spruce1', 'pine0', 'pine1'], 500, 700, 1111, { layer: 'back' });
		grove(x(-1300), x(5600), 340, ['spruce0', 'spruce1', 'pine2', 'birch0'], 460, 620, 1112);
		scatter(x(-1500), x(6000), 170, ['bush2', 'rock1', 'fern0', 'heather0', 'fern1'], 50, 110, 1113);
		bld('marker', x(1500), { w: 80, h: 150, seed: 1114, stones: [{ x: 40, w: 46, h: 124, lean: 0.03, glyph: 'ᚺ' }] }, { key: 'hp-mark' });
		k.lore(x(1540), 'the waystone', 'Hollowpine waystone', [
			'A rune of hail cut deep into the stone, and under it in newer letters: "HOLLOWPINE · THE HUNTERS’ CAIRN · AND NO FURTHER".',
			'Someone has added, in charcoal: "unless you can fly".'
		]);
		bush('log0', x(2900), 110, { sink: 12, rot: 0.04 });
		k.foe('mossWraith', x(4300), { range: 240 });

		/* ------------------------------------------------------------ the shepherds' summer camp */
		district(x(6000), 'The Shepherds’ Meadow');
		road('cart', x(6600), 120, { rot: -0.06 });
		bush('log0', x(7250), 90, { sink: 10, rot: 0.03 });
		k.campfire(x(6950), E.surf(x(6950)), 'cold');
		road('crates', x(7600), 80);
		road('sacks', x(7700), 60, { rot: 0.2 });
		k.lore(x(6950), 'the cold fire', 'An abandoned summer camp', [
			'A cart tipped on its side and two bedrolls, flattened and green with mould. The fire has been out for weeks. A crook leans against a rock, and there are hoof-prints in the mud, going down.',
			'A shepherd’s tally board: forty-one sheep, then thirty, then twelve. The last notch is not a number, just a deep gouge.'
		], { icon: '⛺' });
		k.loot('shepherd-pack', x(7400), 'Under the fallen bedroll, a shepherd’s pack: a waxed flask still warm with spice, and wool socks.', 'frost_draught', { extra: ['ember_rations'], where: 'the pack' });
		grove(x(6000), x(8200), 520, ['pine1', 'birch0'], 420, 560, 1121, { layer: 'back' });
		for (const u of [6300, 7900]) bush('boulder1', x(u), 170, { sink: 18, layer: 'back' });

		/* ------------------------------------------------------------ the beasts' hollow */
		district(x(8800), 'The Hollow');
		const den = k.cave({ mouth: x(9700), x: x(9300), w: 1300, h: 280, name: 'the hollow under the pines', cold: true, exitAt: 'L', mouthW: 130, mouthH: 160 });
		for (const [u, sp, h] of [[9450, 'ice0', 120], [9800, 'boulder-snow0', 110], [10150, 'ice1', 200], [10450, 'boulder-snow0', 160]]) bush(sp, x(u), h, { y: den.floor, layer: 'cave' });
		for (const u of [9600, 10000, 10400]) bush('icicles0', x(u), 80, { y: den.floor - 200, layer: 'cave' });
		k.foe('snowBeast', x(10000), { y: den.floor, cave: true, range: 200, name: 'Hollow Matriarch', hp: 900 });
		k.foe('snowBeast', x(10400), { y: den.floor, cave: true, range: 120 });
		k.lore(x(10300), 'the gnawed bones', 'The den', ['Sheep bones, a lot of them, and a shepherd’s crook bitten clean through. So that is where the flock went.'], { y: den.floor, icon: '🦴' });
		k.loot('hollow-hoard', x(10520), 'At the back of the den, in a nest of wool: the shepherds’ strongbox, dragged here by something that liked the smell of the leather.', 'ember_ruby',
			{ y: den.floor, extra: ['fur_mittens'], where: 'the strongbox', icon: '📦' });
		grove(x(8800), x(12600), 260, ['pine0', 'pine2', 'spruce1', 'birch0'], 440, 620, 1131, { layer: 'back' });
		scatter(x(8800), x(12600), 200, ['bush2', 'rock1', 'fern0'], 50, 120, 1132);
		k.foe('iceArcher', x(11800), { range: 120, detect: 680 });

		/* ------------------------------------------------------------ the snag forest */
		district(x(13000), 'The Snag Forest');
		grove(x(13000), x(15600), 230, ['dead-snow0', 'dead0', 'dead1'], 360, 540, 1141, { layer: 'back' });
		grove(x(13300), x(15400), 480, ['dead-snow0', 'dead1'], 340, 460, 1142);
		scatter(x(13000), x(15600), 220, ['rock-snow0', 'ice0', 'bush-snow0'], 50, 120, 1143);
		k.foe('frostWraith', x(14100), { range: 260 });
		k.foe('frostWraith', x(14900), { range: 200 });
		const snag = bush('dead-snow0', x(14500), 560, { layer: 'mid' });
		k.loot('snag-hollow', x(14500), 'In a hollow of the great dead pine, out of the wind: a hunter’s cache. Arrows, a whetstone, and a crystal on a cord.', 'ember_crystal', { where: 'the hollow tree' });
		void snag;

		/* ------------------------------------------------------------ the rock steps */
		district(x(15800), 'The Rock Steps');
		k.stairs(x(15900), x(16500));
		k.stairs(x(17200), x(18000));
		for (const u of [16700, 17500]) bush('boulder-snow0', x(u), 210, { sink: 22, layer: 'back' });
		k.foe('iceArcher', x(17000), { range: 60, detect: 720 });
		k.foe('snowBeast', x(18200), { range: 260 });
		scatter(x(15800), x(18600), 240, ['rock-snow0', 'ice0'], 60, 140, 1151);

		/* ------------------------------------------------------------ I3: the hunters' cairn */
		district(x(18600), 'The Hunters’ Cairn');
		bld('marker', x(19200), { w: 140, h: 230, seed: 1161, snow: true, post: { x: 70, h: 200, w: 60 } }, { key: 'hp-cairn' });
		k.junction(x(20000), [{ label: 'The Range Foot', way: 'East', to: 'I3_foot', point: 1 }], { snowy: true });
		k.campfire(x(19700), E.surf(x(19700)));
		k.taskNpc({ id: 'odda', name: 'Odda, the Ice-Hunter', x: x(19550), minX: x(19480), maxX: x(19640), icon: '🏹', sprite: 'forest-ranger', tall: 100 }, {
			id: 'oddawall',
			intro: [
				'Warm your hands, there is room. Don’t go any further north with them that colour.',
				'That ahead is the Frostmere Wall. Not a hill — a wall. Rock as straight as a castle’s, one face on top of the next, and no handhold a person can use.',
				'The ones who get over it do it with magic. I watched a girl throw herself up it once, a spell like a fist under her boots, step after step. Never saw her come down.',
				'And if the climb doesn’t stop you, the cold at the top will. Fire — carry fire. A draught, a spell, anything. Bring me back a shard of the crest ice and I’ll believe you made it.'
			],
			waiting: ['Over the Wall, to the top. There is a ridge of blue ice there that never melts. A shard of it, and I’ll owe you.'],
			need: () => F.flag('frostmere_crossed'),
			done: ['You — you went up. By the old gods.', 'Here. My mother’s mittens and the last of my good draught. You’ll want both up there more than I will down here.'],
			after: ['Past the Wall there is only the white and the lights in the sky. Watch for the things that walk in the snow without leaving tracks.'],
			reward: ['frost_draught', 'fur_mittens']
		});
		k.lore(x(19260), 'the hunters’ cairn', 'The hunters’ cairn', [
			'A tall cairn hung with antlers and old rope. Names are scratched into the stones — most with a second mark beside them, a short line. Odda says the line means "did not come back".',
			'North, the cliffs of the Frostmere Wall stand straight up out of the snow, blue-grey and endless.'
		]);
		grove(x(18600), x(21300), 700, ['dead-snow0', 'pine-snow2'], 300, 420, 1162, { layer: 'back' });
		for (const u of [20600, 21000]) bush('ice1', x(u), 170, { layer: 'back' });
		W.walkers.push({ x: x(2200), minX: x(1700), maxX: x(3000), speed: 0.3, sprite: 'forest-ranger', name: 'Trapper' });
		void house; void dress; void plat; void talk;
	});
})(typeof window !== 'undefined' ? window : globalThis);
