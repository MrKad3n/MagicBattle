/* O4–O3 — The Dragonfall Cliffs (916000 – 938000; walking right = north). Column O, rows 4 → 3. A NATURAL LOCK (movement magic).
   Straight on from the Shoulder Road past the O4 shoulder, up the Dragonfall Cliffs: five sheer faces of black rock
   (620–660 px) with ledges between them, in a slip zone, so a plain jump never gets you up a face. Old bones — huge ones —
   are wedged in the ledges. At the top, O3: the Dragonfall Lookout, looking east over Dragon's Crown and the Bonefields,
   and the High Ridge running west to the great caldera (N3). Dropping down is free. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 916000;
		const x = (u) => X + u;
		k.region('dragonfall', X, 'The Dragonfall Cliffs', 'O4 — O3', { openStart: true });

		const P = [[0, -1600], [1800, -1600], [3000, -1680], [4000, -1760]];
		let u = 4000, y = -1760;
		const faces = [], fields = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		const field = (run, rise, dip) => {
			const a = u;
			if (dip) P.push([u + run * 0.35, y - rise * 0.5], [u + run * 0.6, y - rise * 0.5 + dip], [u + run, y - rise]);
			else P.push([u + run * 0.5, y - rise * 0.6], [u + run, y - rise]);
			u += run; y -= rise;
			fields.push({ u0: a, u1: u, y });
		};
		climb(620, 81);  field(1500, 120);
		climb(660, 82);  field(1700, 140, 110);       // the skull ledge
		climb(640, 83);  field(1400, 100);
		climb(660, 84);  field(1500, 120);
		climb(620, 85);                               // the lip, about −5440
		const TOP0 = u, TOP_Y = y;
		P.push([u + 900, y + 20], [u + 2600, y + 120], [u + 4200, y + 220], [19400, -5200], [21380, -5200]);
		const G = C.G(k, X);
		k.ends(X, B - 1600, B - 5200, { openStart: true, openEnd: true });
		G(P);
		E.rough(x(1800), x(3900), 20, 4801);
		for (const f of fields) E.rough(x(f.u0 + 60), x(f.u1 - 60), 12, 4802 + f.u0);
		E.material(x(0), x(22000), M.basalt);
		for (const f of fields) E.material(x(f.u0 + 40), x(f.u1 - 40), M.ash);
		E.material(x(TOP0 + 600), x(TOP0 + 2000), M.ash);
		E.material(x(TOP0 + 2000), x(22000), M.deep);
		E.rockBody(x(0), x(22000));
		k.slip(x(3800), x(TOP0 + 40));
		E.zone(x(0), x(TOP0 - 1200), 'ember', 0, 0);
		E.zone(x(TOP0 - 1200), x(TOP0 + 1800), 'scorch', 0, 0);
		E.zone(x(TOP0 + 1800), x(22000), 'peak', 0.5, 0.8);
		k.ash(x(0), x(TOP0 + 1500), 0.6);
		k.cold(x(TOP0 + 2400), x(22000), 0.25, 1500);
		k.heat(x(0), x(TOP0), 0.5, 1500);
		k.wind(x(TOP0), x(22000), 0.25);
		W.plans = W.plans || {};
		W.plans.dragonfall = { X, faces, steps: [], fields, TOP0, TOP_Y };

		MT.massif(W, E, { x0: x(2600), x1: x(TOP0 + 2000), seed: 4811, snow: false, lava: false, tone: [50, 44, 46], hazeCol: '120,90,80', peaks: [
			[x(fields[0].u0 + 600), 500, 900, 900], [x(fields[2].u0 + 500), 800, 1100, 1000], [x(TOP0 - 250), 900, 1400, 1100]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 4820 + i, side: 1, hot: true }));
		// east: the gulf, the Observatory's spur below, and far off Dragon's Crown over the Bonefields
		MT.range(W, { xa: x(20000), ya: B - 5800, reach: 30000, px: 0.16, seed: 4831, haze: 0.3, h0: 0.44, hs: 0.7, tone: [150, 150, 160],
			peaks: [[-9000, 420, 1400, 1400], [-5000, 560, 1200, 1300], [-1200, 760, 700, 700], [-400, 900, 500, 500], [400, 760, 700, 700], [4000, 520, 1300, 1300], [8000, 440, 1400, 1400]] });
		MT.range(W, { xa: x(12000), ya: B - 4600, reach: 26000, px: 0.32, seed: 4833, haze: 0.14, h0: 0.46, hs: 0.45, snow: false, lava: true, tone: [66, 54, 52], hazeCol: '150,100,80',
			peaks: [[-8000, 420, 1000, 1000], [-4000, 520, 1000, 900], [0, 460, 1000, 1000], [4000, 380, 1000, 1000]] });

		/* ------------------------------------------------------------ the foot */
		district(x(600), 'Under the Dragonfall');
		scatter(x(-800), x(3700), 300, ['rock3', 'boulder1'], 60, 150, 4841, { char: true });
		k.clearProps([x(4000)], 300);
		k.lore(x(2000), 'the cliffs', 'The Dragonfall Cliffs', [
			'North of the shoulder the ground stops and the cliffs begin: black, sheer, in tiers, with narrow ledges between them. Up on the ledges, pale against the black, are bones — too big to be anything you know.',
			'There is no path up. The rock is smooth as a kiln wall. Only magic would do it.'
		]);
		k.foe('cinderBeetle', x(1400), { range: 240, hp: 720 });

		/* ------------------------------------------------------------ the ledges */
		const mid = (f, tt) => x(f.u0 + (f.u1 - f.u0) * (tt == null ? 0.5 : tt));
		const [F0, F1, F2, F3] = fields;
		district(x(F0.u0), 'The First Ledge');
		C.bones(k, mid(F0, 0.25), { parts: 'ribs', len: 700, s: 0.8, seed: 11 });
		k.foe('fireSprite', mid(F0, 0.75), { range: 200, hp: 300 });
		district(x(F1.u0), 'The Skull Ledge');
		C.bones(k, mid(F1, 0.4), { parts: 'skull', dir: -1, s: 1.1, seed: 12 });
		k.lore(mid(F1, 0.15), 'the skull', 'The skull', ['A skull the size of a cart, lying on its side with its jaw in the ash, horns swept back along the ledge. Its teeth are as long as your forearm. Whatever it was, it fell from somewhere higher, a very long time ago.']);
		k.loot('df-skull', mid(F1, 0.82), 'In the eye socket, out of the wind, somebody before you made a cache: two Cooling Draughts and a handful of obsidian.', 'cool_draught', { extra: ['cool_draught', 'obsidian_shard', 'obsidian_shard'], where: 'the socket' });
		district(x(F2.u0), 'The Wind Ledge');
		k.foe('imp', mid(F2, 0.5), { range: 200, hp: 440 });
		district(x(F3.u0), 'The High Ledge');
		C.bones(k, mid(F3, 0.2), { parts: 'ribs', len: 800, s: 0.9, seed: 13 });
		k.foe('fireSprite', mid(F3, 0.7), { range: 200, hp: 320 });

		/* ------------------------------------------------------------ the top, O3 */
		district(x(TOP0), 'The Dragonfall Lookout');
		k.foe('cryoMage', x(TOP0 + 4200), { range: 240, hp: 600 });
		scatter(x(TOP0 + 2400), x(21300), 280, ['boulder-snow0', 'ice0', 'dead-snow0'], 50, 120, 4861);
		bld('marker', x(19800), { w: 110, h: 190, seed: 4851, stones: [{ x: 55, w: 54, h: 170, lean: 0.03, glyph: 'ᛟ' }] }, { key: 'df-end' });
		k.lore(x(18600), 'the view east', 'The Dragonfall Lookout', [
			'The top of the cliffs, and the first snow of Dragon’s Crown. East, below, the Observatory on its spur, one window lit. Past it the land goes pale: a plateau white with something that is not snow, and over it a ring of peaks standing up like the points of a crown.',
			'People call that country Dragon’s Crown, and the white the Bonefields. From up here you can see why.'
		]);
		k.junction(x(20100), [{ label: 'The High Ridge (the bones · the great caldera)', way: 'West', to: 'O3_row', point: -1 }]);
	});
})(typeof window !== 'undefined' ? window : globalThis);
