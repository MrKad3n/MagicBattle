/* M6–M5 — The Burn Line (736000 – 758000; walking right = north). Cinder Ridge, column M.
   North from Ashford up the track the fire came down: the town's burnt outskirts, the black wood, a stream the
   fire leapt, the scorched shrine where Ashford's banner caught, and up onto the ash at M5 beside the Smokewood.
   The banner is one of the three relics Ashford is looking for. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, road, district, scatter, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 736000;
		const x = (u) => X + u;
		k.region('burnline', X, 'The Burn Line', 'M6 — M5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 300, B - 900, { openEnd: true });
		G([
			[620, -300], [2200, -320], [3600, -380], [5200, -420],
			[6800, -480], [8400, -540], [10000, -580], [11600, -640],
			[13200, -700], [14800, -740], [16400, -800], [18000, -860], [19200, -900], [21380, -900]
		]);
		E.rough(x(1800), x(18800), 20, 3101);
		E.material(x(0), x(22000), M.ash);
		E.material(x(600), x(3000), M.dirt);
		E.zone(x(0), x(22000), 'scorch', 0, 0);
		C.volcano(k, x(22000), B - 900, { reach: 48000, span: 12000, big: 0.75, peak: 6000 });
		k.ash(x(0), x(22000), 0.5);
		k.smog(x(2000), x(20000), 0.45);
		k.heat(x(6000), x(22000), 0.3, 2000);
		C.stream(k, X, 9600, 240, 70, { bridge: true });

		district(x(600), 'Ashford’s Outskirts');
		k.junction(x(640), [{ label: 'Ashford (Burnside · Ember Flats)', way: 'East & West', to: 'M6_row', point: -1 }]);
		bld('ruin', x(1600), { moss: false, w: 380, h: 160, seed: 3111 }, { key: 'bl-ruin1', haze: ['#2a1c16', 0.45] });
		bld('ruin', x(2600), { moss: false, w: 300, h: 130, seed: 3112 }, { key: 'bl-ruin2', haze: ['#2a1c16', 0.45] });
		k.lore(x(2200), 'the outskirts', 'Ashford’s outskirts', ['Chimneys standing alone where houses were. The fire came down this track from the north like water down a gutter.']);

		district(x(3600), 'The Black Wood');
		C.charGrove(k, x(3600), x(18800), 230, 340, 500, 3121, { layer: 'back' });
		C.charGrove(k, x(4000), x(18400), 520, 320, 460, 3122);
		k.foe('fireSprite', x(6400), { range: 240, hp: 140 });
		k.foe('imp', x(12800), { range: 240, hp: 220 });

		district(x(9200), 'The Leapt Stream');
		k.lore(x(9400), 'the stream', 'The leapt stream', ['A stream the fire should have stopped at. It didn’t: it jumped the water on the wind. Both banks are black. The water is cool, and it’s the best place on this road to stand.']);

		district(x(13600), 'The Scorched Shrine');
		bld('marker', x(14200), { w: 120, h: 200, seed: 3131, stones: [{ x: 60, w: 60, h: 160, lean: -0.03, glyph: 'ᛉ' }] }, { key: 'bl-shrine' });
		const bn = road('banner', x(14500), 280, { char: true });
		bn.show = () => !F.flag('ashford_banner');
		k.use(x(14500), 'a scorched banner', (p, api) => { api.setFlag('ashford_banner'); api.say([{ name: 'The banner', icon: '🏳️', text: 'Caught on the shrine stone, singed at the edges but whole: the blue and silver banner of Ashford. You fold it carefully.' }]); },
			{ verb: 'take', when: () => !F.flag('ashford_banner') && F.flag('task_ashford_relics') });
		k.lore(x(14000), 'the shrine', 'A wayside shrine', ['A shrine to whoever keeps travellers safe. The fire scorched it black but didn’t crack it. Something blue is snagged on it, flapping.']);

		district(x(18400), 'Up to M5');
		scatter(x(18400), x(21300), 280, ['rock3', 'boulder1'], 60, 140, 3141, { char: true });
		k.junction(x(20100), [{ label: 'The M5 Cairn (Smokewood · Cinder Flank)', way: 'East & West', to: 'M5_row', point: 1 }]);
		void W;
	});
})(typeof window !== 'undefined' ? window : globalThis);
