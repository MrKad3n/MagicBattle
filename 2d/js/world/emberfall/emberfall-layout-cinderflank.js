/* M5–N5 — The Cinder Flank (554000 – 576000; walking right = east). Cinder Ridge, row 5.
   Up the volcano's west flank: a real climb (walkable — the volcano is dangerous, not locked) over ash slopes and
   black flows, past steaming vents and a lava fall, to the Pyre Circle — fire mages who study the mountain from a
   shoulder 1700 px above M5 — then along the ridge to CinderWatch at N5, the smouldering fortress over the vents
   (a landmark here: its gate is barred, and the fortress is entered from the world map). Runs straight on from
   the Smokewood and into the Glass Road. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, scatter, F } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 554000;
		const x = (u) => X + u;
		k.region('cinderflank', X, 'The Cinder Flank', 'M5 — N5', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 900, B - 1800, { openStart: true, openEnd: true });
		G([
			[0, -900], [1600, -920],
			// the lower flank: long ash slopes
			[2800, -1040], [4000, -1200], [5000, -1300], [6000, -1460],
			// the lava fall's ledge
			[6800, -1520], [7600, -1540],
			// the upper flank: steeper, black rock
			[8600, -1720], [9600, -1900], [10600, -2100], [11600, -2300],
			// the Pyre Circle's shoulder
			[12400, -2600], [14600, -2620],
			// along the ridge, down to CinderWatch
			[15800, -2440], [17000, -2240], [18200, -2040], [19200, -1860], [19800, -1800], [22000, -1800]
		]);
		E.rough(x(1800), x(6200), 22, 2701);
		E.rough(x(8000), x(12200), 26, 2702);
		E.rough(x(14800), x(19400), 22, 2703);
		E.material(x(0), x(22000), M.ash);
		for (const [a, b] of [[6400, 8000], [8400, 12400], [16000, 18600]]) E.material(x(a), x(b), M.basalt);
		E.rockBody(x(2000), x(22000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.9);
		k.smog(x(12000), x(22000), 0.3);
		k.heat(x(2000), x(22000), 0.8, 1500);
		// the flank itself rising behind the path: black rock, lava veins
		MT.massif(W, E, { x0: x(1500), x1: x(21000), seed: 271, snow: false, lava: true, tone: [62, 50, 48], hazeCol: '150,90,64',
			peaks: [[x(5200), 500, 1400, 1100], [x(9400), 900, 1600, 1200], [x(13500), 700, 1200, 1300], [x(17800), 1100, 1300, 1500]] });
		for (const u of [3500, 9900, 16600]) C.vent(k, X, u);

		/* ------------------------------------------------------------ the lower flank */
		district(x(600), 'The Lower Flank');
		scatter(x(800), x(6200), 280, ['rock3', 'rock4', 'boulder1'], 60, 140, 2711, { char: true });
		k.lore(x(1800), 'the flank', 'The Cinder Flank', ['The road goes up the mountain’s side in long grey slopes. Every so often the ash slides away underfoot and there is black glass underneath, still warm.']);
		k.foe('fireSprite', x(4600), { range: 240, hp: 140 });

		/* ------------------------------------------------------------ the lava fall */
		district(x(6600), 'The Lava Fall');
		k.fall(x(6950), E.surf(x(6950)) - 520, E.surf(x(6950)) - 10, 120, { lava: true });
		C.lavaPool(k, X, 7050, 260, 70, { flow: 0, heat: 1.6 });
		k.lore(x(6750), 'the fall', 'The lava fall', ['A fall of lava pours off a lip of rock above the road and into a pool beside it, slow as honey and bright as the sun. The air is too hot to breathe deeply.']);
		k.loot('fall-glass', x(7500), 'A splash of lava that cooled to glass on the rock face, banded red and gold. It comes away whole.', 'vent_glass', { where: 'the rock face', icon: '🔥' });

		/* ------------------------------------------------------------ the upper flank */
		district(x(8400), 'The Upper Flank');
		scatter(x(8400), x(12200), 300, ['rock3', 'boulder1'], 60, 150, 2721, { char: true });
		k.foe('imp', x(10400), { range: 260, hp: 220 });
		k.foe('emberMage', x(11600), { range: 200, hp: 220 });

		/* ------------------------------------------------------------ the Pyre Circle */
		district(x(12400), 'The Pyre Circle');
		for (let i = 0; i < 7; i++) bld('marker', x(12700 + i * 260), { w: 70, h: 150 + (i % 3) * 30, seed: 2731 + i, stones: [{ x: 35, w: 40, h: 120 + (i % 3) * 30, lean: (i - 3) * 0.02, glyph: 'ᚲ' }] }, { key: 'pyre-stone' + i });
		k.campfire(x(13500), E.surf(x(13500)));
		house(x(14000), { w: 380, floors: 1, fh: 210, roof: 'slate', wall: 'stone', frame: false, archWin: true, chimney: [0.5], lit: 1, seed: 2738 }, { id: 'pyre-hut', label: 'The Pyre Circle’s lodge', room: 'pyre-hut', kind: 'hermit' });
		k.shade(x(13900), x(14500));
		k.npc({ id: 'pyre_trader', name: 'Brother Ash', x: x(14200), room: 'pyre-hut', floor: 0, minX: x(14100), maxX: x(14300), icon: '🔥', sprite: 'scroll-vendor', hubShop: 'pyre',
			getDialogue() { return k.talk('Brother Ash', '🔥', ['We sell what the mountain gives us. Amber from the burnt wood, rubies from the vents, and draughts for the visitors — we don’t need them ourselves.']); } });
		const vents = ['a', 'b', 'c'];
		const read = () => vents.every(v => F.flag('pyre_vent_' + v));
		k.taskNpc({ id: 'pyre_elder', name: 'Magister Ysolde', x: x(13300), minX: x(13100), maxX: x(13600), icon: '🌋', sprite: 'eldery-sage', tall: 104 }, {
			id: 'pyre_vents',
			intro: [
				'A visitor who walked up the flank on purpose. Sit by the circle — no, not that close.',
				'We are the Pyre Circle. We listen to Cinder Ridge the way a physician listens to a chest. Lately it has been… restless.',
				'Three vents on this road breathe differently when the mountain means to wake: one on the lower flank, one on the upper flank, one on the ridge toward CinderWatch. Stand by each and note what it does. Then come and tell me.'
			],
			waiting: ['The three vents on this road: lower flank, upper flank, the ridge. Stand by each one and read it.'],
			need: read,
			done: [
				'Steady breath on the lower, a stutter on the upper, and the ridge vent… hot and dry. Hm.',
				'Not tonight, then. Not this year, I think. Thank you — and take this. Glass the mountain made for you.'
			],
			after: ['If the ridge vent ever goes quiet, run. That is the one rule we teach.'],
			reward: ['vent_glass', 'cool_draught']
		});
		const ventAt = [[3500, 'a', 'The lower vent breathes slow and steady, like a sleeper.'], [9900, 'b', 'The upper vent stutters — three short breaths, a long one.'], [16600, 'c', 'The ridge vent is dry and very hot. No steam at all for a moment, then a rush.']];
		for (const [u, id, text] of ventAt) k.use(x(u), 'the vent', (p, api) => { api.setFlag('pyre_vent_' + id); api.say([{ name: 'The vent', icon: '🌋', text }]); }, { verb: 'read', when: () => F.flag('task_pyre_vents') && !F.flag('pyre_vent_' + id) });
		lamp(x(13900));

		/* ------------------------------------------------------------ along the ridge to CinderWatch, N5 */
		district(x(15400), 'The Ridge Path');
		k.foe('cinderBeetle', x(17600), { range: 240, hp: 420 });
		district(x(19200), 'Under CinderWatch');
		E.flatten(x(19250), x(20480), Math.round(E.surf(x(19860))), 220);      // the fortress stands on a levelled shelf of the ridge
		bld('tower', x(19300), { moss: false, w: 220, h: 560, roof: 'crenel', banner: '#7a1a10', seed: 2741, windows: false }, { key: 'cw-tower1', haze: ['#24140f', 0.5] });
		bld('gatehouse', x(19540), { w: 640, h: 520, banner: '#7a1a10', closed: true }, { key: 'cw-gate', haze: ['#24140f', 0.5] });
		bld('tower', x(20200), { moss: false, w: 240, h: 640, roof: 'crenel', banner: '#7a1a10', seed: 2742, windows: false }, { key: 'cw-tower2', haze: ['#24140f', 0.5] });
		// smoke leaking off the walls and towers
		for (const [u, h] of [[19410, 600], [20320, 680], [19700, 560], [20000, 560]]) k.smoke(x(u), E.surf(x(u)) - h, { rate: 1.4 });
		k.lore(x(19860), 'the gate', 'CinderWatch', [
			'The fortress stands over the vents on the ridge, its walls blackened, smoke leaking from its arrow-slits. The great gate is barred from inside, and the bars are hot to the touch.',
			'Whatever holds CinderWatch now, it isn’t the King’s men. (CinderWatch is entered from the world map.)'
		]);
		W.glows = W.glows || [];
		W.glows.push({ x: x(19860), y: E.surf(x(19860)) - 200, r: 320, a: 0.5 });
		k.junction(x(20000) + 560, [{ label: 'The Crater Road', way: 'South', to: 'Nc_n', point: -1 }, { label: 'The Sulphur Climb', way: 'North', to: 'Nc_up', point: 1 }]);
		void bush; void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
