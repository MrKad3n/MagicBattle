/* K5–L5 — Kettleford (510000 – 532000; walking right = east). Cinder Ridge, row 5.
   The upland village above EmberFall: the ford it is named for, its windmill on the hill, the hives on the slope
   toward the burn (their honey tastes of smoke now), and the orchards running east to L5. Runs straight on from
   the Shrine Road and into the Smokewood. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, grove, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 510000;
		const x = (u) => X + u;
		k.region('kettleford', X, 'Kettleford', 'K5 — L5', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 600, B - 500, { openStart: true, openEnd: true });
		G([
			[0, -600], [2400, -600], [3600, -560], [5000, -540],
			[6200, -620], [7000, -760], [7800, -780], [8600, -640],      // the mill hill
			[9800, -560], [12000, -540], [13400, -580], [15200, -560],
			[16600, -520], [18400, -500], [22000, -500]
		]);
		E.rough(x(2600), x(5200), 14, 2501);
		E.rough(x(9600), x(18000), 16, 2502);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(3400), x(6000), M.dirt);
		E.material(x(16000), x(22000), M.meadow);
		E.zone(x(0), x(22000), 'farm', 0, 0);
		k.ash(x(17000), x(22000), 0.15);
		C.stream(k, X, 2700, 300, 80, { flow: 1.4 });

		/* ------------------------------------------------------------ the ford */
		district(x(600), 'The Kettle Ford');
		k.lore(x(2400), 'the ford', 'The Kettle Ford', ['The stream runs shallow over flat stones here, warm from somewhere upstream. The village says the mountain heats it like a kettle. Wade across — it’s the only way.']);
		grove(x(600), x(3000), 300, ['willow0', 'oak1'], 340, 420, 2511, { layer: 'back' });

		/* ------------------------------------------------------------ Kettleford village */
		district(x(3400), 'Kettleford');
		house(x(3700), { w: 440, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], shutters: '#6a5a2a', flowers: ['#f7d64a', '#f2f0e6'], seed: 2521 }, { id: 'kf-house1', label: 'A cottage', room: 'kf-house1', kind: 'farm' });
		house(x(4300), { w: 500, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.7], seed: 2522, sign: { side: 1, icon: 'key' }, lanterns: true }, { id: 'kf-inn', label: 'The Smoky Hive', room: 'kf-inn', kind: 'inn' });
		smoke(x(4300) + 350, E.surf(x(4550)) - 520);
		lamp(x(4200)); lamp(x(4900));
		k.npc({ id: 'kf_innkeeper', name: 'Bettany', x: x(4500), room: 'kf-inn', floor: 0, minX: x(4400), maxX: x(4700), icon: '🍯', sprite: 'inn-keeper',
			getDialogue() { return k.talk('Bettany', '🍯', ['Welcome to the Smoky Hive. Everything here tastes a bit of the mountain — bread, beer, honey. You get used to it. You start to miss it.']); } });
		W.walkers.push({ x: x(4100), minX: x(3500), maxX: x(5200), speed: 0.3, sprite: 'merchant', name: 'Villager' });

		/* ------------------------------------------------------------ the mill hill */
		district(x(6200), 'Mill Hill');
		bld('windmillBody', x(7200), { w: 220, h: 440 }, { key: 'kf-windmill', y: E.surf(x(7310)) });
		W.mills = W.mills || [];
		W.mills.push({ x: x(7200) + 110, y: E.surf(x(7310)) - 440 + 40, r: 280 });
		k.lore(x(7600), 'the mill', 'Kettleford mill', ['The sails turn slow in the smoky wind. On a clear day from up here you can count the farms all the way to the burn.']);

		/* ------------------------------------------------------------ the hives */
		district(x(9600), 'The Hives');
		for (const u of [10200, 10500, 10800, 11300]) road('crates', x(u), 70);
		const hivesDone = () => F.flag('kf_hives_smoked');
		k.taskNpc({ id: 'kf_beekeeper', name: 'Old Aldous', x: x(10700), minX: x(10500), maxX: x(11000), icon: '🐝', sprite: 'eldery-sage', tall: 98 }, {
			id: 'kf_hives',
			intro: [
				'Mind the bees. They’re cross. The smoke off the ridge used to calm them; lately it comes in so thick it riles them instead.',
				'There’s a smoker in the hut by the last hive. Puff each hive gently — just a little — and they’ll settle. My lungs aren’t up to it any more.'
			],
			waiting: ['Use the smoker on the hives, gently. They’re the boxes along the slope.'],
			need: hivesDone,
			done: ['Listen to that. A good hum. Thank you.', 'Take a jar. It’s the best thing the burn ever gave us.'],
			after: ['When the mountain sleeps the honey goes pale again. I’ve only seen that twice.'],
			reward: ['ember_honey', 'cool_draught']
		});
		k.use(x(11300), 'the hives', (p, api) => { api.setFlag('kf_hives_smoked'); api.say([{ name: 'The hives', icon: '🐝', text: 'You puff the smoker gently along the hives. The angry buzz drops to a contented hum.' }]); },
			{ verb: 'smoke', when: () => F.flag('task_kf_hives') && !hivesDone() });
		scatter(x(9600), x(12000), 160, ['flowers-gold', 'flowers-white', 'bush-flower0', 'flowers-pink'], 40, 80, 2531);

		/* ------------------------------------------------------------ the east orchards, L5 */
		district(x(12400), 'The East Orchards');
		grove(x(12400), x(16400), 200, ['apple0', 'apple1'], 280, 360, 2541);
		grove(x(12400), x(16400), 400, ['oak0', 'oak3'], 360, 440, 2542, { layer: 'back' });
		grove(x(16800), x(22400), 360, ['apple0', 'oak0', 'apple1'], 300, 420, 2543, { layer: 'back' });
		k.loot('orchard-ladder', x(15200), 'At the top of an abandoned ladder in the orchard, a bag of apples and a little jar sealed with wax.', 'ember_honey', { where: 'the ladder', icon: '🪜' });
		for (const u of [13800, 18600]) W.slimes.push({ x: x(u), w: 60, h: 46 });
		k.junction(x(20000), [{ label: 'The Orchard Climb', way: 'South', to: 'Lc_n', point: -1 }, { label: 'The Steamway', way: 'North', to: 'Lc_up', point: 1 }]);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
