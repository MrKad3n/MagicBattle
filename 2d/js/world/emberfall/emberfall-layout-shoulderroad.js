/* O5–O4 — The Shoulder Road (894000 – 916000; walking right = north). Column O, rows 5 → 4.
   Straight on from the Obsidian Run past O5, north along the eastern shoulder of the high cone: the glass slopes,
   the upper course of the great flow (a wide lava run to bridge), a broken lookout, and the end of the road at O4, a
   bare shoulder looking east across a gulf of smoke at the Volcano Observatory on its spur. The cone's summit road
   (N4–O4) comes down the cliffs here; nothing goes up them without magic. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, road, district, scatter } = k;
		const C = global.EmberfallCinder;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 894000;
		const x = (u) => X + u;
		k.region('shoulderroad', X, 'The Shoulder Road', 'O5 — O4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1200, B - 1600, { openStart: true, openEnd: true });
		G([
			[0, -1200], [1400, -1220], [2600, -1260], [4000, -1300],    // the glass slopes
			[5400, -1340], [6600, -1380],
			[7400, -1400], [10200, -1420],                              // the upper flow (dug out below)
			[11400, -1460], [12600, -1500], [14000, -1520],             // the lookout
			[15400, -1560], [16800, -1580], [18200, -1600], [21380, -1600]
		]);
		E.rough(x(1400), x(6600), 18, 3801);
		E.rough(x(11200), x(18000), 20, 3802);
		E.material(x(0), x(22000), M.basalt);
		E.material(x(14000), x(22000), M.ash);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.7);
		k.heat(x(0), x(22000), 0.6, 1200);
		const flow = C.lavaPool(k, X, 7800, 1500, 200, { bridge: true, flow: 18, heat: 1.4 });
		if (FF && FF.spout) FF.spout(W, { x: x(8550), y: flow.y, p: 4.8, o: 1.1, h: 320, w: 74 });
		// the cone towering on the west (left) as you go north, and the Observatory far out east
		global.EmberfallMountains.range(W, { xa: x(16000), ya: B - 4800, reach: 22000, px: 0.35, seed: 381, haze: 0.1, h0: 0.46, hs: 0.5, snow: false, tone: [66, 56, 54], hazeCol: '150,100,80',
			peaks: [[-8000, 420, 900, 900], [-5200, 560, 900, 900], [-2400, 700, 900, 800], [400, 820, 1000, 900], [3200, 560, 900, 1000], [6000, 420, 1000, 1000]] });
		W.farStructs = W.farStructs || [];
		W.farStructs.push({ order: 0.3, x0: x(10000), x1: x(32000), draw(ctx, cam, t, vw, vh) {
			const sc = vh / 840, ox = vw / 2 + (x(28000) - (cam.x + vw / 2)) * 0.25;
			if (ox < -200 || ox > vw + 200) return;
			const base = vh * 0.5;
			ctx.save();
			ctx.fillStyle = 'rgb(84,66,60)';
			ctx.beginPath(); ctx.moveTo(ox - 140 * sc, base + 40 * sc); ctx.lineTo(ox - 40 * sc, base - 60 * sc); ctx.lineTo(ox + 50 * sc, base - 70 * sc); ctx.lineTo(ox + 150 * sc, base + 40 * sc); ctx.fill();
			ctx.fillStyle = 'rgb(70,58,56)';
			ctx.fillRect(ox - 12 * sc, base - 150 * sc, 26 * sc, 84 * sc);
			ctx.beginPath(); ctx.arc(ox + 1 * sc, base - 150 * sc, 20 * sc, Math.PI, 0); ctx.fill();
			ctx.fillStyle = 'rgba(255,200,120,' + (0.7 + 0.3 * Math.sin(t * 1.3)).toFixed(3) + ')';
			ctx.fillRect(ox - 4 * sc, base - 130 * sc, 8 * sc, 10 * sc);
			ctx.restore();
		} });
		W.farStructs.sort((a, b) => a.order - b.order);

		district(x(600), 'The Glass Slopes');
		scatter(x(-800), x(6600), 300, ['rock3', 'rock4', 'boulder1'], 60, 140, 3811, { char: true });
		k.foe('fireSprite', x(3400), { range: 240, hp: 200 });
		k.foe('imp', x(5600), { range: 240, hp: 300 });

		district(x(7200), 'The Upper Flow');
		k.lore(x(7300), 'the flow', 'The upper flow', ['Higher up, the great flow runs wide and fast, straight off the cone’s flank. The miners’ bridge is the only crossing for a day’s walk. It spits; mind it.']);
		k.foe('fireSprite', x(10600), { range: 200, hp: 200 });

		district(x(11800), 'The Old Lookout');
		bld('tower', x(12600), { moss: false, w: 200, h: 340, seed: 3821, broken: true }, { key: 'sh-tower', haze: ['#2a1c16', 0.35] });
		k.lore(x(12900), 'the lookout', 'The old lookout', ['A watch-tower from the days when someone watched the mountain for a living. The top has gone. The stair goes up to nothing.']);
		k.loot('lookout-chest', x(12350), 'Under the stair, a watchman’s box nobody came back for: a lens, a cooling draught and a chip of red glass.', 'cool_draught', { extra: ['vent_glass'], where: 'the box' });
		k.foe('cinderBeetle', x(14600), { range: 260, hp: 600 });

		district(x(16400), 'The O4 Shoulder');
		scatter(x(16400), x(19400), 320, ['rock3', 'boulder1'], 60, 150, 3831, { char: true });
		k.foe('emberMage', x(17400), { range: 200, hp: 380 });
		k.junction(x(20100), [{ label: 'The Summit (down from the cone)', way: 'West', to: 'O4_row', point: -1 }]);
		bld('marker', x(20600), { w: 110, h: 180, seed: 3832, stones: [{ x: 55, w: 54, h: 160, lean: -0.03, glyph: 'ᛟ' }] }, { key: 'sh-end' });
		k.lore(x(20900), 'the view east', 'The Volcano Observatory', ['A bare shoulder. East, across a gulf of smoke, a stone tower stands alone on its spur with one window lit. There is no way across from here.', 'Above you on the west, the cone’s cliffs go straight up into its own smoke. Ahead, north, the Dragonfall Cliffs — black, sheer, and with something pale wedged in them.']);
		void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
