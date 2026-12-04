/* O6–O5 — The Obsidian Run (872000 – 894000; walking right = north). Cinder Ridge, column O.
   North from O6 under the Iron Marches up the eastern edge of the great flow: the miners' second camp at Glassford,
   the sulphur terraces, the cold Marchwater coming down off the mountains, the flow's crusted margin, and up to the
   O5 shoulder at the end of the Glass Road. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, road, lamp, district, scatter, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 872000;
		const x = (u) => X + u;
		k.region('obsidianrun', X, 'The Obsidian Run', 'O6 — O5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 700, B - 1200, { openEnd: true });
		G([
			[620, -700], [2400, -720], [3800, -780], [5200, -820],
			[6200, -860], [8000, -880],      // Glassford
			[9200, -940], [10400, -980], [11600, -1020],      // the sulphur terraces
			[12800, -1060], [14400, -1080],
			[15600, -1120], [17200, -1160], [18600, -1190], [19400, -1200], [21380, -1200]
		]);
		E.rough(x(1800), x(6000), 18, 3301);
		E.rough(x(8200), x(19000), 20, 3302);
		E.material(x(0), x(22000), M.basalt);
		E.material(x(0), x(3000), M.rock);
		E.material(x(5800), x(8200), M.ash);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(4000), 'scorch', 0, 0);
		E.zone(x(4000), x(22000), 'ember', 0, 0);
		C.volcano(k, x(22000), B - 900, { reach: 48000, span: 12000, big: 0.85, peak: -6000 });
		// the Iron Marches standing over the whole west side of the road
		global.EmberfallMountains.range(W, { xa: x(9000), ya: B - 4200, reach: 22000, px: 0.35, seed: 813, haze: 0.1, h0: 0.46, hs: 0.42, snow: false, tone: [92, 88, 92], hazeCol: '160,140,130',
			peaks: [[-9000, 420, 900, 900], [-6400, 560, 900, 900], [-3800, 640, 900, 800], [-1200, 520, 900, 1000], [1400, 600, 1000, 900], [4000, 480, 900, 1000], [6600, 560, 1000, 900], [9200, 420, 1000, 1000]] });
		k.ash(x(2000), x(22000), 0.65);
		k.smog(x(8600), x(12000), 0.4);      // the sulphur terraces
		k.heat(x(8600), x(22000), 0.55, 1200);
		for (const u of [9500, 10300, 11100]) C.vent(k, X, u, { heat: 1.1 });
		C.stream(k, X, 12900, 280, 80, { bridge: true, flow: 0.8 });
		C.lavaPool(k, X, 15800, 600, 120, { bridge: true, flow: 12 });

		district(x(600), 'Under the Iron Marches');
		k.junction(x(640), [{ label: 'The Lava Steps', way: 'West', to: 'O6_row', point: -1 }]);
		scatter(x(800), x(5400), 300, ['rock0', 'rock1', 'boulder1'], 60, 150, 3311);
		k.lore(x(1800), 'the edge', 'The edge of the flow', ['On your left the grey mountains of the Iron Marches; on your right the black edge of the great flow. The road runs north between them.']);

		district(x(5800), 'Glassford');
		house(x(6400), { w: 420, floors: 2, roof: 'slate', wall: 'stone', frame: false, chimney: [0.4], seed: 3321, sign: { side: 1, icon: 'key' } }, { id: 'glassford', label: 'Glassford Bunkhouse', room: 'glassford', kind: 'lodge' });
		bld('mineMouth', x(7200), { w: 260, h: 220, seed: 3322 }, { key: 'gf-mine' });
		road('crates', x(7700), 100); road('cart', x(7900), 130);
		lamp(x(6300)); lamp(x(7600));
		C.charGrove(k, x(5000), x(9000), 420, 300, 420, 3323, { layer: 'back' });
		scatter(x(5600), x(8600), 260, ['rock3', 'rock4', 'boulder1'], 50, 120, 3324, { char: true });
		scatter(x(12000), x(19800), 340, ['rock3', 'rock4', 'boulder1'], 60, 150, 3325, { char: true });
		road('sacks', x(8100), 70);
		k.shade(x(6200), x(8000));
		k.npc({ id: 'glassford_cook', name: 'Rook the Cook', x: x(6600), room: 'glassford', floor: 0, minX: x(6500), maxX: x(6750), icon: '🍲', sprite: 'inn-keeper', hubShop: 'miners',
			getDialogue() { return k.talk('Rook the Cook', '🍲', ['Bunks, beans and cold draughts for the glass-cutters. Hessa runs the Glasspit, I run the stomachs.', 'If you’re going up past the vents, take water. If you’re going to the spring, take me with you.']); } });
		W.walkers.push({ x: x(7400), minX: x(6200), maxX: x(8000), speed: 0.3, sprite: 'black-smith', name: 'Glass-cutter' });

		district(x(9000), 'The Sulphur Terraces');
		k.lore(x(9900), 'the terraces', 'The sulphur terraces', ['Shelves of yellow crust stepping up the slope, each with its own steaming crack. The miners scrape the crust off in sacks. The smell gets into everything.']);
		k.loot('sulphur-sack', x(11400), 'A sack of scraped sulphur someone left to come back for, and a cooling draught tied to its neck.', 'sulphur', { extra: ['cool_draught'], where: 'the sack' });

		district(x(12600), 'Marchwater');
		k.lore(x(12700), 'the water', 'Marchwater', ['The cold stream from the Iron Marches cuts across the road here on its way to the spring below. Stand in it a moment.']);

		district(x(15400), 'The Flow’s Margin');
		k.foe('imp', x(14800), { range: 240, hp: 220 });
		k.foe('cinderBeetle', x(17600), { range: 240, hp: 420 });

		district(x(18800), 'The O5 Shoulder');
		k.junction(x(20100), [{ label: 'The Glass Road', way: 'West', to: 'O5_row', point: 1 }]);
		void F;
	});
})(typeof window !== 'undefined' ? window : globalThis);
