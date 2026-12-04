/* L6–L5 — The Orchard Climb (668000 – 690000; walking right = north). Cinder Ridge, column L.
   North from the L6 waymark up terraced orchards and vineyards on the warm slope that faces the ridge — the
   mountain's heat ripens the fruit early here — past the press-house and the old watch-oak, to L5 at the
   east end of Kettleford's orchards. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, house, road, lamp, district, grove, scatter, stairsArt, retaining } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 668000;
		const x = (u) => X + u;
		k.region('orchardclimb', X, 'The Orchard Climb', 'L6 — L5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 100, B - 500, { openEnd: true });
		G([
			[620, -100], [2400, -110],
			// the terraces: level beds with short stairs between
			[3000, -110, 'l'], [3100, -180], [5000, -180, 'l'], [5100, -250], [7000, -250, 'l'], [7100, -320], [9000, -320],
			[10400, -360], [12000, -380], [13600, -420], [15200, -440],
			[16800, -470], [18400, -490], [19400, -500], [21380, -500]
		]);
		E.rough(x(9200), x(19000), 14, 3001);
		E.material(x(0), x(22000), M.meadow);
		for (const [a, b] of [[3000, 3100], [5000, 5100], [7000, 7100]]) { k.stairs(x(a - 40), x(b + 40)); E.material(x(a - 40), x(b + 40), M.flag); }
		E.material(x(16000), x(22000), M.meadow);
		E.zone(x(0), x(22000), 'farm', 0, 0);
		C.volcano(k, x(22000), B - 900, { reach: 48000, span: 12000, big: 0.55, peak: 10000 });
		k.ash(x(16000), x(22000), 0.15);

		district(x(600), 'The L6 Waymark');
		k.junction(x(640), [{ label: 'The East Road (Eastfold · Ashford)', way: 'East & West', to: 'L6_row', point: -1 }]);
		district(x(2800), 'The Terraces');
		for (const [a, b] of [[3100, 5000], [5100, 7000], [7100, 9000]]) {
			for (let u = a + 60; u < b - 60; u += 150) k.bush(u % 300 < 150 ? 'bush-berry0' : 'bush1', x(u), 80);
			grove(x(a + 100), x(b - 100), 260, ['apple0', 'apple1'], 260, 330, 3010 + a, { layer: 'back' });
		}
		house(x(8200), { w: 400, floors: 2, roof: 'red', wall: 'stone', frame: false, chimney: [0.3], seed: 3021, sign: { side: 1, icon: 'wheat' } }, { id: 'presshouse', label: 'The press-house', room: 'presshouse', kind: 'mill' });
		k.npc({ id: 'press_ada', name: 'Ada the Presser', x: x(8350), room: 'presshouse', floor: 0, minX: x(8250), maxX: x(8500), icon: '🍎', sprite: 'inn-keeper',
			getDialogue() { return k.talk('Ada the Presser', '🍎', ['Cinder-slope cider. The mountain warms the ground and the apples come a month early. Sweet as anything — and a little smoky.', 'Have a cup. Not too many, the climb’s steep.']); } });
		k.loot('press-jug', x(8500), 'A stoneware jug of cider left to cool in the press-house, with a label: "for walkers". Under it, a cooling draught.', 'cool_draught', { room: 'presshouse', y: E.surf(x(8400)), where: 'the jug' });
		lamp(x(8100));

		district(x(10200), 'The Upper Orchards');
		grove(x(10200), x(15200), 210, ['apple0', 'apple1', 'oak1'], 280, 380, 3031);
		scatter(x(10200), x(15200), 170, ['flowers-gold', 'flowers-white', 'bush0'], 40, 90, 3032);
		for (const u of [11400, 14200]) W.slimes.push({ x: x(u), w: 60, h: 46 });

		district(x(15600), 'The Watch-Oak');
		k.tree('oak-big', x(16400), 620, { layer: 'mid' });
		k.lore(x(16500), 'the watch-oak', 'The watch-oak', ['An enormous old oak, the biggest tree on this side of the burn. Someone has nailed a ladder to it and built a platform in the crown: a lookout for fires.']);
		grove(x(16800), x(22400), 360, ['apple0', 'oak0', 'apple1'], 300, 420, 3041, { layer: 'back' });
		district(x(18800), 'The L5 Orchards');
		k.junction(x(20100), [{ label: 'Kettleford (Kettleford · Smokewood)', way: 'East & West', to: 'L5_row', point: 1 }]);
		void road; void stairsArt; void retaining;
	});
})(typeof window !== 'undefined' ? window : globalThis);
