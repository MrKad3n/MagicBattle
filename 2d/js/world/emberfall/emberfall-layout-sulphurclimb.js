/* N5–N4 — The Sulphur Climb (826000 – 848000; walking right = north). Column N, rows 5 → 4.
   Straight on from the Crater Road past CinderWatch's gate, north along the ridge between the two volcano arcs: the
   yellow vent-fields, the Sulphur Camp (the miners' outpost: bunkhouse, store, a mine into the ridge and a foreman with
   a job for you), the camp's spoil heaps, and up to the high ash at N4 under the second cone. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, road, lamp, district, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 826000;
		const x = (u) => X + u;
		k.region('sulphurclimb', X, 'The Sulphur Climb', 'N5 — N4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1800, B - 2200, { openStart: true, openEnd: true });
		G([
			[0, -1800], [1600, -1800], [2800, -1840], [4000, -1880],    // off the ridge
			[5200, -1920], [6400, -1960], [7400, -1980],                // the vent-fields
			[8000, -2000], [11200, -2010],                              // the Sulphur Camp (levelled)
			[12200, -2060], [13400, -2100], [14600, -2120],             // the spoil heaps
			[15800, -2160], [17000, -2180], [18400, -2200], [21380, -2200]
		]);
		E.rough(x(1600), x(7600), 20, 3701);
		E.rough(x(12000), x(19000), 22, 3702);
		E.material(x(0), x(22000), M.ash);
		E.material(x(4400), x(7600), M.basalt);
		E.material(x(8000), x(11200), M.dirt);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.6);
		k.smog(x(4400), x(7800), 0.45);
		k.heat(x(0), x(8000), 0.6, 1200);
		k.heat(x(11200), x(22000), 0.55, 1200);
		k.shade(x(8200), x(11000));      // the camp's awnings and walls
		for (const u of [4800, 5900, 7000]) C.vent(k, X, u, { heat: 1.2 });
		global.EmberfallMountains.range(W, { xa: x(18000), ya: B - 4600, reach: 22000, px: 0.35, seed: 371, haze: 0.12, h0: 0.46, hs: 0.45, snow: false, tone: [66, 56, 54], hazeCol: '150,100,80',
			peaks: [[-8000, 400, 900, 900], [-5000, 540, 900, 900], [-2000, 640, 900, 800], [1000, 760, 1000, 900], [4000, 560, 900, 1000], [7000, 420, 1000, 1000]] });

		district(x(600), 'North of CinderWatch');
		scatter(x(-800), x(4400), 300, ['rock3', 'rock4', 'boulder1'], 60, 140, 3711, { char: true });
		k.lore(x(1700), 'the ridge', 'The ridge road', ['Behind you, CinderWatch’s walls on the ridge. Ahead, the ridge runs on north between two smoking arcs of hills, the near one to the west and, further, a single tall cone that never stops smoking.']);
		k.foe('fireSprite', x(3200), { range: 240, hp: 200 });

		district(x(4400), 'The Vent-Fields');
		k.lore(x(6400), 'the crust', 'The vent-fields', ['The ground is yellow and white and stinks of eggs. Every crack breathes. Miners in masks scrape the crust into sacks and hurry on.']);
		k.foe('imp', x(6600), { range: 240, hp: 300 });

		/* ------------------------------------------------------------ the Sulphur Camp */
		district(x(8000), 'The Sulphur Camp');
		house(x(8400), { w: 460, floors: 2, roof: 'slate', wall: 'stone', frame: false, chimney: [0.25], seed: 3721, lanterns: true, sign: { side: 1, icon: 'gem' } },
			{ id: 'sulphurcamp', label: 'Sulphur Camp Bunkhouse', room: 'sulphurcamp', kind: 'lodge' });
		smoke(x(8400) + 115, E.surf(x(8600)) - 520);
		bld('mineMouth', x(9700), { w: 280, h: 230, seed: 3722 }, { key: 'sc-mine' });
		road('crates', x(9400), 100); road('sacks', x(9480), 70); road('cart', x(10500), 130); road('sacks', x(10800), 70);
		lamp(x(8300)); lamp(x(9600)); lamp(x(11000));
		k.npc({ id: 'sulphur_store', name: 'Brannoch the Storekeeper', x: x(8700), room: 'sulphurcamp', floor: 0, minX: x(8600), maxX: x(8850), icon: '🟡', sprite: 'black-smith', hubShop: 'sulphurcamp',
			getDialogue() { return k.talk('Brannoch the Storekeeper', '🟡', ['Masks, draughts, picks. And sulphur, if you’re mad enough to want more of it.']); } });
		const samples = () => F.flag('sulphur_sample1') && F.flag('sulphur_sample2');
		k.taskNpc({ id: 'foreman_ysolde', name: 'Foreman Ysolde', x: x(10200), minX: x(10000), maxX: x(10700), icon: '⛏️', sprite: 'forest-ranger' }, {
			id: 'sulphur_samples',
			intro: [
				'You walk well on hot ground. Good. I sent two lads out to stake claims and they came back without their sample sacks. Dropped them running from something.',
				'One’s on the vent-fields south of camp. The other’s up past the spoil heaps, on the high ash toward N4. Bring me both and I’ll pay you in glass.'
			],
			waiting: ['Two sacks: one on the vent-fields to the south, one on the high ash to the north.'],
			need: samples,
			done: ['Both of them, and only a little scorched. That’s a season’s claims staked.', 'Here. Glass from the deep seam, and a draught for the road.'],
			after: ['If you go north, don’t go up the cone. Nobody climbs it. There’s no path, only cliffs.'],
			reward: ['vent_glass', 'cool_draught', 'cool_draught']
		});
		k.use(x(5400), 'a dropped sample sack', (p, api) => { api.setFlag('sulphur_sample1'); api.say([{ name: 'The sack', icon: '🟡', text: 'A sample sack, stamped with the Sulphur Camp’s mark, half buried in yellow crust. You sling it over your shoulder.' }]); },
			{ verb: 'pick up', when: () => !F.flag('sulphur_sample1') && F.flag('task_sulphur_samples') });
		k.use(x(17400), 'a dropped sample sack', (p, api) => { api.setFlag('sulphur_sample2'); api.say([{ name: 'The sack', icon: '🟡', text: 'The second sack, torn, its crust spilled. Something has been nosing at it. You take what’s left.' }]); },
			{ verb: 'pick up', when: () => !F.flag('sulphur_sample2') && F.flag('task_sulphur_samples') });
		W.walkers.push({ x: x(9000), minX: x(8200), maxX: x(11000), speed: 0.3, sprite: 'black-smith', name: 'Miner' });
		W.walkers.push({ x: x(10400), minX: x(9200), maxX: x(11000), speed: 0.25, sprite: 'merchant', name: 'Sack-carrier' });

		district(x(11600), 'The Spoil Heaps');
		scatter(x(11600), x(16000), 260, ['rock3', 'rock4', 'boulder1'], 60, 150, 3731, { char: true });
		k.foe('cinderBeetle', x(13600), { range: 260, hp: 600 });
		k.foe('cinderBeetle', x(15400), { range: 240, hp: 600 });

		district(x(16400), 'The High Ash');
		scatter(x(16400), x(21300), 340, ['rock3', 'boulder1'], 60, 150, 3741, { char: true });
		k.foe('emberMage', x(18600), { range: 200, hp: 360 });
		k.junction(x(20100), [{ label: 'The N4 Crossroads (Temple Arc · the Summit)', way: 'East & West', to: 'N4_row', point: 1 }]);
	});
})(typeof window !== 'undefined' ? window : globalThis);
