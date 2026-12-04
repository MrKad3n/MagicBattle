/* J2–J1 — The Lights' Edge (232000 – 254000; walking right = north). Beyond the range.
   North from the J2 ice-shelter toward the place where the aurora seems to touch the ground. The ruins of the
   Lightwatchers' observatory, a forest of glowing ice pillars, the cryomancers who still keep its rites, and at J1 the
   hollow where the lights come down. Runs straight on from the Rimefang Col (no transition); closed at J1. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, dress, plat, district, scatter, F } = k;
		const X = 232000;
		const x = (u) => X + u;
		k.region('lightsedge', X, 'The Lights’ Edge', 'J2 — J1', { openStart: true });

		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2500, B - 2400, { openStart: true });
		G([
			[620, -2492], [2400, -2507],
			// the pillar wood
			[3000, -2539], [6400, -2513],
			// the observatory hill
			[7000, -2605], [7600, -2676], [10200, -2661],
			// down into the lights' hollow
			[10800, -2573], [11400, -2505], [14800, -2458],
			// the rime steps and J1
			[15400, -2490], [16400, -2476], [17000, -2488], [21380, -2408]
		]);
		E.rough(x(620), x(2400), 26, 1701);
		E.rough(x(15400), x(17000), 22, 1702);
		E.material(x(0), x(22000), M.deep);
		E.material(x(7600), x(10200), M.flag);
		E.material(x(11400), x(14800), M.ice);
		E.zone(x(0), x(22000), 'glacial', 1, 1);
		// distant ranges (drawn-only sky)
		global.EmberfallMountains.range(W, { xa: x(11000), ya: B - 3100, reach: 18000, px: 0.2, seed: 153, haze: 0.3, h0: 0.38, tone: [126, 140, 164],
			peaks: [[-8000, 560, 1500, 1500], [-4000, 700, 1500, 1400], [0, 640, 1500, 1500], [4000, 740, 1400, 1500], [8000, 600, 1500, 1500]] });
		k.wind(x(620), x(3000), 0.6);
		k.wind(x(15400), x(21400), 0.7);
		k.cold(x(0), x(22000), 0.6);
		k.blizzard(x(0), x(22000), 1);

		/* ------------------------------------------------------------ the pillar wood */
		district(x(600), 'The Pillar Wood');
		for (let u = 2800, i = 0; u < 6400; u += 220 + (i * 131) % 180, i++) bush(i % 2 ? 'ice1' : 'ice0', x(u), 220 + (i * 71) % 220, { layer: i % 3 === 0 ? 'back' : 'mid' });
		k.motes(x(2800), x(6400), '#b8ffd8');
		k.foe('frostWraith', x(3600), { range: 300, hp: 340 });
		k.foe('frostMantis', x(5400), { range: 260, hp: 500 });
		scatter(x(620), x(2600), 300, ['boulder-snow0'], 50, 110, 1711);

		/* ------------------------------------------------------------ the Lightwatchers' observatory */
		district(x(7000), 'The Lightwatchers’ Observatory');
		bld('ruin', x(7700), { w: 900, h: 260, seed: 1721, snow: true, windows: [[0.2, 0.5, 40, 70], [0.5, 0.5, 40, 70], [0.8, 0.5, 40, 70]] }, { key: 'le-obs' });
		bld('tower', x(8800), { w: 240, h: 460, roof: 'crenel', seed: 1722, windows: false, snow: true }, { key: 'le-tower' });
		const tt = Math.round(E.surf(x(8920)) - 460);
		plat(x(8790), tt - 6, 260, 30, { thin: true });
		for (const [u, h] of [[8700, 120], [8620, 240], [8700, 360]]) k.ledge(x(u), Math.round(E.surf(x(u))) - h, 80, 'stone');
		dress('telescope', x(8920), 120, { y: tt });
		k.use(x(8920), 'the great lens', (p, api) => {
			api.setFlag('lightwatch_seen');
			api.say([
				{ name: 'The great lens', icon: '🔭', text: 'A lens as wide as a cartwheel, still in its brass ring. You turn it north. The aurora fills it — and inside the light, slow and huge, shapes moving, like fish seen from under the ice.' },
				{ name: 'The great lens', icon: '🔭', text: 'Etched on the ring: "THEY ARE NOT LIGHTS. WE WATCH SO THAT WE WILL KNOW WHEN THEY COME DOWN."' }
			]);
		}, { y: tt, verb: 'look through' });
		k.loot('obs-archive', x(9600), 'In the observatory’s collapsed archive, a tube of star-charts — and between them, pressed flat, a sliver of aurora glass.', 'aurora_glass', { extra: ['survey_lens'], where: 'the archive' });
		k.foe('cryoMage', x(8200), { range: 200, hp: 320, name: 'Lightwatcher Adept' });
		k.foe('cryoMage', x(9800), { range: 200, hp: 320, name: 'Lightwatcher Adept' });
		k.foe('iceArcher', x(8920), { y: tt, range: 30, detect: 800, hp: 300 });

		/* ------------------------------------------------------------ the lights' hollow */
		district(x(11000), 'The Lights’ Hollow');
		W.glows = W.glows || [];
		for (const u of [11800, 12800, 13800]) W.glows.push({ x: x(u), y: E.surf(x(u)) - 100, r: 360, a: 0.5 });
		k.motes(x(11400), x(14800), '#9fffd0');
		k.lore(x(12800), 'the hollow', 'Where the lights come down', [
			'The ice here is lit from beneath, green and violet, shifting. The aurora overhead seems to hang lower, close enough to hear: a faint crackle, like frost forming on glass.',
			'Footprints cross the hollow — one pair, human, going north. They stop in the middle, as if whoever made them simply rose.'
		], { icon: '🌌' });
		k.foe('frostWraith', x(12200), { range: 300, hp: 360 });
		k.foe('frostWraith', x(13600), { range: 300, hp: 360 });
		k.foe('glacierSentinel', x(14300), { range: 220, hp: 1400 });

		/* ------------------------------------------------------------ J1 */
		district(x(15400), 'The Rime Steps');
		k.stairs(x(15400), x(16400), 'stone');
		k.foe('frostMantis', x(18000), { range: 300, hp: 520 });
		k.campfire(x(19400), E.surf(x(19400)));
		k.junction(x(20100), [{ label: 'The Pale Rim', way: 'West', to: 'J1_rim', point: -1 }], { snowy: true });
		k.lore(x(20700), 'the last fire', 'A watch-fire', ['A Lightwatchers’ watch-fire, kept burning in an iron basket. Someone feeds it. You never see who.']);
		void F;
	});
})(typeof window !== 'undefined' ? window : globalThis);
