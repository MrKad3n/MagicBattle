/* M4–M3 — The Cinderfrost Notch (780000 – 802000; walking right = north). Column M, rows 4 → 3. A DEAD END.
   Straight on from the West Arc Road past the M4 crossroads, north along the end of the western volcano arc to where
   it runs into the Frostmere Range: grey ash, then ash lying on snow (the black snow), vents melting holes in a glacier,
   and the notch — a wall of black rock and blue ice where fire country and the range meet. No way on. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 780000;
		const x = (u) => X + u;
		k.region('cinderfrost', X, 'The Cinderfrost Notch', 'M4 — M3', { openStart: true });

		const P = [
			[0, -1900], [1600, -1900], [2800, -1960], [4000, -2040],      // the ash slopes
			[5400, -2100], [6800, -2160], [8000, -2200],
			[9200, -2260], [10400, -2320], [11800, -2360],                // the black snow
			[13000, -2420], [14200, -2480], [15600, -2520],               // the steaming ice
			[16800, -2580], [18000, -2640], [19000, -2680], [19800, -2700]
		];
		let u = 19800, y = -2700;
		const faces = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		climb(1000, 3701);                                // the notch wall
		const G = C.G(k, X);
		G(P);
		k.ends(X, B - 1900, B + y, { openStart: true, openEnd: true });
		E.rough(x(1600), x(8000), 20, 3711);
		E.rough(x(9000), x(19400), 22, 3712);
		E.material(x(0), x(22000), M.ash);
		E.material(x(10600), x(12400), M.deep);
		E.material(x(12400), x(16000), M.frost);
		E.material(x(16000), x(22000), M.deep);
		E.material(x(19600), x(22000), M.basalt);
		E.rockBody(x(0), x(22000));
		k.slip(x(19600), x(22000));
		// fire to frost along the way, never in one jump
		E.zone(x(0), x(7000), 'ember', 0, 0);
		E.zone(x(7000), x(12000), 'scorch', 0, 0);
		E.zone(x(12000), x(22000), 'peak', 0.5, 0.85);
		k.ash(x(0), x(14000), 0.7);
		k.heat(x(0), x(8000), 0.5, 1500);
		k.cold(x(14000), x(22000), 0.3, 2000);
		k.smog(x(12400), x(17000), 0.45, { steam: true });
		W.plans = W.plans || {};
		W.plans.cinderfrost = { X, faces };

		// behind: the arc's last smoking hills to the south-west, and the range ahead
		MT.range(W, { xa: x(18000), ya: B - 5400, reach: 30000, px: 0.42, seed: 3721, haze: 0.06, hs: 0.8,
			peaks: [[-7000, 560, 900, 900], [-3800, 760, 900, 800], [-600, 900, 900, 800], [2600, 1000, 900, 900], [6000, 760, 1000, 1000]] });
		MT.range(W, { xa: x(6000), ya: B - 4400, reach: 22000, px: 0.35, seed: 3722, haze: 0.12, h0: 0.46, hs: 0.42, snow: false, lava: true, tone: [70, 60, 58], hazeCol: '150,100,80',
			peaks: [[-8000, 400, 900, 900], [-4000, 520, 900, 900], [0, 460, 1000, 900], [4000, 360, 900, 1000]] });
		MT.massif(W, E, { x0: x(19000), x1: x(22600), seed: 3725, peaks: [[x(faces[0].u1 + 250), 900, 900, 900]] });
		MT.crags(W, E, x(faces[0].u0), x(faces[0].u1), { seed: 3730, side: 1, hot: true });

		/* ------------------------------------------------------------ the ash slopes */
		district(x(600), 'The Arc’s End');
		scatter(x(-1200), x(8000), 320, ['rock3', 'rock4', 'boulder1'], 60, 150, 3741, { char: true });
		C.charGrove(k, x(3000), x(7000), 520, 300, 440, 3742);
		for (const uu of [2600, 5600]) C.vent(k, X, uu);
		k.lore(x(1700), 'the arc', 'The end of the arc', ['North of the M4 crossroads the western arc runs out of fire. The ash thins, the ground cools, and ahead the Frostmere Range stands across the way like a door.']);
		k.foe('imp', x(4200), { range: 240, hp: 360 });
		k.foe('cinderBeetle', x(7000), { range: 260, hp: 700 });

		/* ------------------------------------------------------------ the black snow */
		district(x(8400), 'The Black Snow');
		scatter(x(8400), x(12400), 240, ['boulder1', 'dead-snow0', 'stump-snow0'], 50, 120, 3751, { char: true });
		for (const uu of [9600, 11200]) C.vent(k, X, uu);
		k.lore(x(9000), 'the snow', 'The black snow', ['Snow, but grey — every flake that fell came down through ash. Where the vents breathe, it has melted into black pools that freeze again at the edges.']);
		k.foe('frostWraith', x(10600), { range: 260, hp: 480, name: 'Ash Wraith' });
		k.loot('cf-cairn', x(11800), 'A cairn of black stones with a lump of glass on top, and under it a tin: two Cooling Draughts and two Warming Draughts, packed together by somebody who knew this road.', 'cool_draught', { extra: ['frost_draught', 'frost_draught', 'cool_draught'], where: 'the tin' });

		/* ------------------------------------------------------------ the steaming ice */
		district(x(12400), 'The Steaming Ice');
		E.flatten(x(13400), x(14800), B - 2440);
		W.water.push({ x0: x(13500), x1: x(14700), y: B - 2442, bed: B - 2380, frozen: true, cold: true });
		E.material(x(13400), x(14800), M.ice);
		C.vent(k, X, 15400);
		C.steam(k, x(12600), x(16200), () => E.surf(x(14100)) + 10);
		scatter(x(15000), x(19200), 240, ['ice0', 'ice1', 'boulder-snow0'], 50, 120, 3761);
		k.foe('cryoMage', x(16400), { range: 220, hp: 540 });

		/* ------------------------------------------------------------ the notch */
		district(x(17600), 'The Notch');
		k.clearProps([x(faces[0].u0)], 320);
		k.lore(x(18400), 'the notch', 'The Cinderfrost Notch', ['The valley ends in a wall: black rock below, glazed by old heat, and blue ice above it, hanging off the range. Water runs down the black and freezes on the blue.', 'Fire on one side, frost on the other, and between them no path at all.']);
		k.foe('glacierSentinel', x(19000), { range: 260, hp: 1400, name: 'The Notch Warden' });
		k.foe('fireSprite', x(17800), { range: 200, hp: 300 });
		void bld; void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
