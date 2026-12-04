/* K4–L4 — The Steamwood (984000 – 1006000; walking right = east). Row 4.
   Straight on from the Rangeside past the K4 crossroads. Farmland gives way to woods going east:
   black earth that steams between the trees, ferns, a geyser field, all heated by Cinder Ridge next door, and the
   hot-spring village of Steamhollow at L4 — a bathhouse inn, a spring-house, a market of salts and draughts. The bathkeeper wants
   the three springs that feed her baths unchoked (one is up the Steamway, two are out in the Steamwood). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, grove, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 984000;
		const x = (u) => X + u;
		k.region('thaw', X, 'The Steamwood', 'K4 — L4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1700, B - 1300, { openStart: true, openEnd: true });
		G([
			[0, -1700], [1600, -1700], [2800, -1660], [4000, -1620],     // the last farms
			[5200, -1580], [6400, -1540], [7600, -1500],                 // the steaming earth
			[8800, -1460], [10400, -1440],                               // the geyser field
			[11600, -1400], [12800, -1360], [13600, -1330],
			[14200, -1320], [19400, -1300], [22000, -1300]               // Steamhollow
		]);
		E.rough(x(1600), x(10600), 20, 4001);
		C.stream(k, X, 5600, 220, 70, { hot: true });
		C.stream(k, X, 15200, 360, 80, { hot: true, flow: 0.4 });      // the open bath
		C.stream(k, X, 17800, 260, 70, { hot: true, flow: 0.4 });
		E.material(x(0), x(22000), M.meadow);
		E.material(x(0), x(3000), M.meadow);
		E.material(x(3000), x(5000), M.meadow);
		E.material(x(5000), x(8000), M.meadow);
		E.material(x(8400), x(11000), M.rock);
		E.material(x(14000), x(20000), M.flag);
		E.zone(x(0), x(4400), 'farm', 0, 0);
		E.zone(x(4400), x(22000), 'pine', 0, 0);
		k.smog(x(4000), x(22000), 0.5, { steam: true });
		C.steam(k, x(4400), x(11000), () => E.surf(x(8000)) + 20);
		global.EmberfallMountains.range(W, { xa: x(9000), ya: B - 4800, reach: 26000, px: 0.3, seed: 401, haze: 0.3, h0: 0.4, hs: 0.65, tone: [130, 142, 160],
			peaks: [[-9000, 600, 1500, 1500], [-5000, 720, 1400, 1500], [-1000, 640, 1500, 1400], [3000, 520, 1500, 1500], [7000, 420, 1500, 1500]] });

		/* ------------------------------------------------------------ the last farms */
		district(x(600), 'The Last Farms');
		scatter(x(-800), x(4200), 260, ['boulder1', 'fern0', 'birch0'], 50, 120, 4011);
		k.lore(x(2200), 'the wood', 'The Steamwood', ['The fields end in a ragged line of trees. Past it the ground is black and wet and breathing out steam: the same fire that feeds Cinder Ridge runs under these roots.']);

		/* ------------------------------------------------------------ the steaming earth */
		district(x(4400), 'The Steaming Earth');
		// woods either side of the geyser field (the field itself is bare crusted rock)
		for (const [a0, b0, s] of [[4400, 8200, 4021], [11200, 14000, 4023]]) {
			grove(x(a0), x(b0), 420, ['birch0', 'birch1', 'pine1', 'spruce0'], 360, 500, s, { layer: 'back' });
			scatter(x(a0), x(b0), 170, ['fern0', 'fern1', 'reeds0', 'bush2'], 50, 110, s + 1);
		}
		k.foe('thornWolf', x(7000), { range: 260, hp: 560, name: 'Fog Wolf' });
		// the second choked spring
		k.use(x(7300), 'a choked spring', (p, api) => { api.setFlag('steam_spring2'); api.say([{ name: 'The spring', icon: '♨️', text: 'A slab of fallen rock over a hole in the ground. You lever it aside; the spring under it coughs and starts to steam.' }]); },
			{ verb: 'clear', when: () => !F.flag('steam_spring2') && F.flag('task_steam_springs') });

		/* ------------------------------------------------------------ the geyser field */
		district(x(8400), 'The Geyser Field');
		scatter(x(8400), x(11000), 260, ['rock2', 'boulder1'], 50, 120, 4031);
		if (FF && FF.spout) {
			FF.spout(W, { x: x(9000), y: E.surf(x(9000)), p: 5.5, o: 0, h: 300, w: 58, water: true });
			FF.spout(W, { x: x(9800), y: E.surf(x(9800)), p: 4.6, o: 2.0, h: 360, w: 64, water: true });
			FF.spout(W, { x: x(10500), y: E.surf(x(10500)), p: 6.4, o: 4.1, h: 280, w: 56, water: true });
		}
		k.lore(x(8600), 'the field', 'The geyser field', ['Holes in the rock, rimmed with white crust. Every so often one gurgles, hisses, and throws boiling water higher than a house. Watch for the bubbling.']);
		// the third choked spring, out among the geysers
		k.use(x(10150), 'a choked spring', (p, api) => { api.setFlag('steam_spring3'); api.say([{ name: 'The spring', icon: '♨️', text: 'Stones packed into the vent by the last tremor. You pull them out, and jump back as it roars.' }]); },
			{ verb: 'clear', when: () => !F.flag('steam_spring3') && F.flag('task_steam_springs') });
		k.foe('mossWraith', x(11600), { range: 260, hp: 400, name: 'Steam Wraith' });

		/* ------------------------------------------------------------ Steamhollow */
		district(x(13800), 'Steamhollow');
		const bath = house(x(14200), { w: 560, floors: 2, roof: 'red', wall: 'plaster', chimney: [0.2, 0.8], lit: 0.9, seed: 4041, lanterns: true, sign: { side: 1, icon: 'mug' } },
			{ id: 'steamhollow-bath', label: 'The Steamhollow Bathhouse', room: 'steamhollow-bath', kind: 'inn' });
		smoke(x(14200) + 112, bath.y - 520); smoke(x(14200) + 448, bath.y - 520);
		house(x(16000), { w: 380, floors: 1, fh: 220, roof: 'slate', wall: 'stone', frame: false, seed: 4042, sign: { side: -1, icon: 'potion' } },
			{ id: 'steamhollow-salts', label: 'The Salt-House', room: 'steamhollow-salts', kind: 'barn' });
		house(x(18500), { w: 400, floors: 2, roof: 'thatch', wall: 'wood', chimney: [0.5], seed: 4043 }, { id: 'steamhollow-home', label: 'A bathers’ lodging', room: 'steamhollow-home', kind: 'farm' });
		bld('shelter', x(17200), { w: 300, h: 160, seed: 4044 }, { key: 'sh-springhouse' });
		for (const u of [14100, 15900, 17100, 18400, 19500]) lamp(x(u));
		road('crates', x(16500), 90); road('sacks', x(16560), 70);
		k.npc({ id: 'steamhollow_salts', name: 'Pell the Salt-Seller', x: x(16200), room: 'steamhollow-salts', floor: 0, minX: x(16100), maxX: x(16300), icon: '♨️', sprite: 'merchant', hubShop: 'steamhollow',
			getDialogue() { return k.talk('Pell the Salt-Seller', '♨️', ['Draughts for the heat of the ridge, salts for the cold of the range. Steamhollow sits right between the two, so we sell both.']); } });
		const allSprings = () => F.flag('steam_spring1') && F.flag('steam_spring2') && F.flag('steam_spring3');
		k.taskNpc({ id: 'bathkeeper_odile', name: 'Odile the Bathkeeper', x: x(14600), room: 'steamhollow-bath', floor: 0, minX: x(14400), maxX: x(14900), icon: '🛁', sprite: 'inn-keeper' }, {
			id: 'steam_springs',
			intro: [
				'Welcome to Steamhollow. Sit, soak, thaw out. Only — the water’s lukewarm, and that’s my fault, or the mountain’s.',
				'Three springs feed these baths. When Cinder Ridge shakes, rock comes down and they choke. One is up the Steamway to the south, by the road-shrine. Two are out west in the Steamwood: one in the steaming ground, one out among the geysers.',
				'Clear all three and I’ll see you right.'
			],
			waiting: ['Three springs: one by the road-shrine up the Steamway, two out west in the Steamwood (the steaming ground and the geyser field).'],
			need: allSprings,
			done: ['Feel that? The pipes are knocking. That’s hot water coming. Thank you.', 'Take these — salts from the deep spring, and the best draught in the house. And come back and bathe whenever you like.'],
			after: ['The water’s perfect today. Thanks to you.'],
			reward: ['spring_salts', 'spring_salts', 'frost_draught', 'ember_honey']
		});
		k.npc({ id: 'steamhollow_bather', name: 'A pink bather', x: x(15400), minX: x(15300), maxX: x(15500), icon: '🧖', sprite: 'merchant',
			getDialogue() { return k.talk('A pink bather', '🧖', ['I walked over the Rangeside for this. Worth every blister.']); } });
		W.walkers.push({ x: x(16800), minX: x(14000), maxX: x(19600), speed: 0.3, sprite: 'eldery-sage', name: 'Bather' });
		W.walkers.push({ x: x(18000), minX: x(15600), maxX: x(19800), speed: 0.25, sprite: 'forest-ranger', name: 'Salt-carrier' });
		scatter(x(13800), x(21300), 360, ['bush0', 'fern1', 'flowers-white'], 40, 80, 4045);
		k.junction(x(20100), [{ label: 'The Steamway (the road-shrine · the Orchard Climb)', way: 'South', to: 'Lc_4', point: -1 }, { label: 'The Mistwater Gorge', way: 'North', to: 'Lc_3', point: 1 }]);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
