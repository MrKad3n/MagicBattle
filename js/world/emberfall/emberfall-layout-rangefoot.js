/* I3–J3 — The Range Foot (328000 – 350000; walking right = east).
   The last walkable shelf on the near side of the Frostmere Range, running east along the bottom of the cliffs from
   the hunters' cairn (I3) to the last watch-post (J3). The Wall stands over it the whole way. Kestrel Lodge (warm,
   a fire, a trader), an avalanche fan, an ice cave in the cliff's foot, the frozen bodies of a failed climb, and
   the Rimefang wind spilling down near J3. A place to get ready — or to decide not to go. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, dress, lamp, district, grove, scatter, F, SHOPS, ITEMS } = k;
		const X = 328000;
		const x = (u) => X + u;
		k.region('rangefoot', X, 'The Range Foot', 'I3 — J3');

		Object.assign(ITEMS, {
			crest_ice: { name: 'Crest Ice', type: 'gem', icon: '🧊', rarity: 'rare', stats: { magicControl: 3, manaRegen: 1 }, price: 120, desc: 'Blue ice from the top of the Frostmere Range. It is colder than your hand can explain.' },
			aurora_glass: { name: 'Aurora Glass', type: 'gem', icon: '🌌', rarity: 'epic', stats: { magicPower: 4, magicControl: 2 }, price: 260, desc: 'A sliver of ice that holds a moving ribbon of green light inside it.' },
			whiteout_cloak: { name: 'Whiteout Cloak', type: 'material', icon: '🧥', rarity: 'rare', stats: { magicDefence: 3 }, price: 150, desc: 'Felted wool and white fox. Worn by the hunters who go above the cliffs.' }
		});
		SHOPS.kestrel = { title: 'Kestrel Lodge Stores', stock: ['frost_draught', 'fur_mittens', 'climbing_rope', 'ember_potion_hp', 'ember_rations'] };

		/* ------------------------------------------------------------ the land */
		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2600, B - 2900);
		G([
			[620, -2600], [2600, -2620],
			// Kestrel Lodge's yard
			[3000, -2640], [5400, -2640],
			// the avalanche fan: a hummocky slope of old snow and boulders
			[5800, -2700], [6400, -2660], [7000, -2740], [7600, -2700], [8200, -2780],
			// the ice cave's apron
			[8600, -2800], [10600, -2800],
			// the climbers' rest
			[11200, -2820], [13400, -2840],
			// the narrows, close under the cliff
			[13800, -2860], [16600, -2860],
			// the wind gap under the Rimefang
			[17200, -2880], [19000, -2900], [21380, -2900]
		]);
		E.rough(x(620), x(2800), 18, 1301);
		E.rough(x(5600), x(8400), 40, 1302);
		E.rough(x(13600), x(16800), 20, 1303);
		E.material(x(600), x(22000), M.snow);
		E.material(x(3000), x(5400), M.cold);
		E.material(x(8600), x(10600), M.ice);
		E.material(x(13800), x(16600), M.rock);
		E.rockBody(x(13800), x(16600));
		E.zone(x(0), x(22000), 'alpine', 1, 1);
		k.wind(x(5600), x(8400), 0.35);
		k.wind(x(17000), x(21300), 0.7);

		/* the Frostmere Range over everything, the whole length of the shelf: the near peaks, and the far ones */
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3400, reach: 16000, px: 0.42, seed: 211, haze: 0, h0: 0.42,
			peaks: [[-9000, 520, 900, 900], [-7000, 700, 900, 800], [-4800, 560, 800, 900], [-2800, 760, 900, 700], [-700, 620, 800, 800], [1400, 800, 700, 900], [3600, 600, 900, 800], [5600, 740, 800, 900], [7800, 560, 900, 900], [9600, 680, 900, 900]] });
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3400, reach: 18000, px: 0.2, seed: 233, haze: 0.28, h0: 0.36, tone: [126, 140, 164],
			peaks: [[-8000, 620, 1600, 1500], [-4000, 760, 1500, 1500], [0, 820, 1500, 1500], [4000, 740, 1500, 1500], [8000, 640, 1500, 1500]] });

		/* ------------------------------------------------------------ I3: the cairn end */
		district(x(600), 'Under the Wall');
		k.junction(x(640), [{ label: 'The Hunters’ Cairn', way: 'North & South', to: 'I3_col', point: -1 }], { snowy: true });
		scatter(x(620), x(2800), 200, ['boulder-snow0', 'ice0', 'stump-snow0'], 50, 110, 1321);
		k.foe('frostWraith', x(2100), { range: 200 });

		/* ------------------------------------------------------------ Kestrel Lodge */
		district(x(2900), 'Kestrel Lodge');
		const lodge = house(x(3300), { w: 620, floors: 2, roof: 'slate', wall: 'logs', chimney: [0.25, 0.8], lit: 1, seed: 1331, snowRoof: true, lanterns: true, sign: { side: 1, icon: 'key' } },
			{ id: 'kestrel', label: 'Kestrel Lodge', room: 'kestrel', kind: 'lodge' });
		k.campfire(x(4200), E.surf(x(4200)));
		k.smoke && k.smoke(x(3300) + 155, lodge.y - 420, { rate: 1 });
		road('cart', x(4500), 130);
		road('crates', x(4700), 90);
		dress('telescope', x(5000), 110);
		lamp(x(3200));
		lamp(x(4050));
		k.npc({ id: 'kestrel_keeper', name: 'Maren of Kestrel', x: x(3600), room: 'kestrel', floor: 0, minX: x(3450), maxX: x(3800), icon: '🦅', sprite: 'inn-keeper', hubShop: 'kestrel', tall: 100,
			getDialogue() {
				const L = (a) => k.talk('Maren of Kestrel', '🦅', a);
				if (F.flag('frostmere_crossed')) return L(['Back from the top! Sit, eat, thaw. Then tell me everything and I will tell you how much of it I believe.']);
				return L([
					'Kestrel Lodge — last roof under the Wall. Hunters, surveyors, fools. We feed all three.',
					'Want to go up? Then buy draughts. Buy more draughts than that. At the crest the cold will stop you dead in a minute if you have no fire in you.',
					'And understand: you do not walk up the Wall. There’s no path. You need a spell that throws you — up and up, face after face. Or you go home.'
				]);
			} });
		k.lore(x(3450), 'the climbers’ board', 'The climbers’ board', [
			'A board of names. Beside each: WEST WALL or RIMEFANG, a date, and either a little sun (came back) or nothing.',
			'Near the bottom, "V." and "RIMEFANG", and no sun. Someone has drawn a sun anyway, small, in pencil.'
		], { room: 'kestrel', y: lodge.y, icon: '📋' });
		k.loot('kestrel-loft', x(3700), 'In the lodge loft, a hunter’s spare kit hung to dry and forgotten: a white fox cloak, stiff with frost.', 'whiteout_cloak', { room: 'kestrel', y: lodge.y - 200, where: 'the loft' });
		W.walkers.push({ x: x(4300), minX: x(3900), maxX: x(5200), speed: 0.3, sprite: 'forest-ranger', name: 'Kestrel Hunter' });

		/* ------------------------------------------------------------ the avalanche fan */
		district(x(5600), 'The Avalanche Fan');
		for (const [u, sp, h] of [[5900, 'boulder-snow0', 220], [6500, 'boulder-snow0', 180], [7100, 140], [7700, 'boulder-snow0', 260], [8100, 120]]) bush(sp, x(u), h, { sink: 24 });
		k.foe('snowBeast', x(7200), { range: 320 });
		k.loot('fan-sled', x(7450), 'Half buried in the old avalanche: a hunter’s sled, splintered. In the runner-box, a pouch nobody came back for.', 'ember_crystal', { extra: ['frost_draught'], where: 'the sled' });

		/* ------------------------------------------------------------ the blue cave */
		district(x(8600), 'The Blue Cave');
		const blue = k.cave({ mouth: x(9200), x: x(8800), w: 1600, h: 300, name: 'the blue cave', snowy: true, cold: true, exitAt: 'L', mouthW: 140, mouthH: 170 });
		for (const [u, sp, h] of [[9000, 'ice1', 240], [9400, 'ice0', 140], [9900, 'ice1', 280], [10300, 'ice0', 160]]) bush(sp, x(u), h, { y: blue.floor, layer: 'cave' });
		for (const u of [9100, 9600, 10100]) bush('icicles0', x(u), 100, { y: blue.floor - 220, layer: 'cave' });
		W.glows = W.glows || [];
		W.glows.push({ x: x(9700), y: blue.floor - 140, r: 320, a: 0.6 });
		k.motes(x(8900), x(10300), '#bfe6ff');
		k.foe('crystalScarab', x(9700), { y: blue.floor, cave: true, range: 220 });
		k.foe('frostWraith', x(10100), { y: blue.floor, cave: true, range: 160 });
		k.loot('blue-seam', x(10250), 'Deep in the cave, where the light is bluest, the ice is clear as a window. Behind it something glints — you chip it free: a shard of crest ice, carried down by the glacier.', 'crest_ice', { y: blue.floor, where: 'the ice wall', icon: '🧊' });

		/* ------------------------------------------------------------ the climbers' rest */
		district(x(11000), 'The Climbers’ Rest');
		road('sacks', x(11650), 60, { rot: 0.2 });
		k.campfire(x(11900), E.surf(x(11900)), 'cold');
		k.lore(x(12300), 'the frozen climbers', 'The climbers’ rest', [
			'Three shapes under the snow, roped together, sitting as if they had only stopped to rest. Their packs are full of rope. None of them had any fire.',
			'One holds a scrap of paper in a fist: "Sixth face. Wind took the line. Too cold to cast. Going to sleep a little."'
		], { icon: '🪢' });
		k.loot('climbers-packs', x(12500), 'From the climbers’ packs: a coil of good rope and a sealed draught nobody got to drink.', 'climbing_rope', { extra: ['frost_draught'], where: 'the packs' });

		/* ------------------------------------------------------------ the narrows */
		district(x(13600), 'The Narrows');
		for (const u of [14000, 14800, 15600, 16300]) bush('icicles0', x(u), 90, { y: E.surf(x(u)) - 260, layer: 'front' });
		k.foe('iceArcher', x(14600), { range: 90, detect: 760 });
		k.foe('glacierSentinel', x(15800), { range: 220 });
		scatter(x(13600), x(16800), 230, ['boulder-snow0', 'ice0'], 50, 130, 1351);

		/* ------------------------------------------------------------ J3: the wind gap */
		district(x(17000), 'The Wind Gap');
		for (const [u, h] of [[17400, 200], [18300, 240], [19200, 180]]) { bush('ice1', x(u), h, { layer: 'back' }); bush('ice0', x(u + 140), 110); }
		k.foe('frostWraith', x(18200), { range: 240 });
		k.junction(x(20100), [{ label: 'The Last Watch-Post', way: 'North & South', to: 'J3_col', point: 1 }], { snowy: true });
		k.lore(x(20700), 'the wind', 'Under the Rimefang', ['The wind pours down out of the notch in the ridge above, hard enough to lean on. The snow it carries stings like sand.']);
		grove(x(17000), x(21000), 900, ['dead-snow0'], 280, 380, 1361, { layer: 'back' });
		void bld;
	});
})(typeof window !== 'undefined' ? window : globalThis);
