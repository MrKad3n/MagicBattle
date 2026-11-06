/* I3–I2 — The Frostmere Wall (234000 – 256000; walking right = north). THE WEST CROSSING — a natural lock.
   The road climbs over the Frostmere Range through a saddle ~5000 px above the hunters' cairn. Up from I3: rolling
   foothills, then the mountain's flank — six cliff faces of broken, slanted rock (560–620 px each) with snowfields
   between them. Steep rock gives no footing (slip zone, emberfall-world.js): you slide off it and cannot jump from it,
   so a plain jump (~360 px) never gets you up a face. You need movement magic: a self-cast knockback launch of about
   Power 5–6 from the top of a jump, chained launches, a strong forceJump, a teleport or portal, or a wall-sticking
   spell. Up there the cold kills (emberfall-cold.js). The massif and its summits tower over the whole climb.
   North of the saddle the mountain's long back falls 5000 px to the snow valley: snow slopes and broken rock steps
   (each ≤ 280 px, so you can always jump back up), into the blizzard and the I2 snow camp.
   Runs straight on (no transition) from the Hollowpine Ascent and into the Aurora Drift. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, district, scatter, grove } = k;
		const MT = global.EmberfallMountains;
		const X = 234000;
		const x = (u) => X + u;
		k.region('frostwall', X, 'The Frostmere Wall', 'I3 — I2', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land, built as we go
		   faces[]: the cliff faces you climb; steps[]: the rock steps on the way down; fields[]: the snowfields */
		const P = [[620, -2600], [1100, -2640], [1700, -2760], [2200, -2900], [2600, -3000]];
		let u = 2600, y = -3000;
		const faces = [], steps = [], fields = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		const field = (run, rise, dip) => {
			const a = u;
			if (dip) P.push([u + run * 0.35, y - rise * 0.5], [u + run * 0.6, y - rise * 0.5 + dip], [u + run, y - rise]);
			else P.push([u + run * 0.5, y - rise * 0.6], [u + run, y - rise]);
			u += run; y -= rise;
			fields.push({ u0: a, u1: u, y });
		};
		const drop = (fall, seed) => { const f = MT.face(u, y, y + fall, { seed, min: 1.9, max: 5 }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); steps.push({ u0: u, u1: f.end, lo: y + fall, hi: y }); u = f.end; y += fall; };
		const slope = (run, fall) => { P.push([u + run * 0.5, y + fall * 0.45], [u + run, y + fall]); u += run; y += fall; };

		climb(580, 11);  field(900, 180);
		climb(620, 12);  field(1000, 260);
		climb(580, 13);  field(1100, 120, 160);      // a hanging bowl
		climb(620, 14);  field(900, 200);
		climb(600, 15);  field(800, 220);
		climb(580, 16);                              // the headwall
		const SADDLE0 = u;
		P.push([u + 400, y - 30], [u + 900, y - 40], [u + 1300, y - 10]);      // the saddle
		u += 1300; y -= 10;
		const SADDLE1 = u, SADDLE_Y = y;
		// the long back of the mountain: snow slopes and broken rock steps down toward the valley
		// (the slopes take whatever height the rock steps don't, so the road lands exactly on the valley floor)
		const DROPS = [[700, 270], [800, 280], [900, 260], [700, 280], [900, 270], [800, 260], [1000, 280], [700, 270]];
		const RESERVE = 160;      // left for the moraine at the bottom
		const stepFall = DROPS.reduce((a, d) => a + d[1], 0);
		const runSum = DROPS.reduce((a, d) => a + d[0], 0);
		const slopeFall = (-2400 - y) - stepFall - RESERVE;
		DROPS.forEach(([run, fall], i) => { slope(run, slopeFall * run / runSum); drop(fall, 40 + i); });
		// then out across the glacier's tongue and its moraine to the valley floor at B−2400
		const runOut = Math.max(1200, 18600 - u);
		P.push([u + runOut * 0.3, y + RESERVE * 0.45], [u + runOut * 0.55, y + RESERVE * 0.4], [u + runOut, -2400]);
		u += runOut; y = -2400;
		P.push([21380, -2400]);
		const G = (pts) => E.ground(pts.map(([uu, yy, m]) => m ? [x(uu), B + yy, m] : [x(uu), B + yy]));
		k.ends(X, B - 2600, B - 2400, { openStart: true, openEnd: true });
		G(P);
		E.rough(x(1100), x(2580), 26, 1401);
		for (const f of fields) E.rough(x(f.u0 + 60), x(f.u1 - 60), 14, 1402 + f.u0);
		E.material(x(0), x(22000), M.deep);
		E.material(x(0), x(1000), M.snow);      // the snow of the road below, until the mountain begins
		E.material(x(1100), x(2600), M.rock);
		for (const f of faces.concat(steps)) E.material(x(f.u0 - 4), x(f.u1 + 4), M.rock);
		E.rockBody(x(1000), x(u));
		k.slip(x(2400), x(u));
		E.zone(x(0), x(2400), 'alpine', 1, 1);
		E.zone(x(2400), x(22000), 'glacial', 1, 1);
		k.wind(x(1000), x(SADDLE1 + 2000), 0.85);
		// the cold: it creeps in on the flank, kills on the saddle, and never lets go beyond
		k.cold(x(faces[2].u0), x(faces[5].u0), 1.3, 1500);
		k.cold(x(faces[5].u0), x(SADDLE1 + 1500), 3.2, 300);
		k.cold(x(SADDLE1 + 1500), x(22000), 0.7);
		k.crest(x(SADDLE0), x(SADDLE1), B + SADDLE_Y + 120, 'The saddle of the Frostmere Wall');
		k.blizzard(x(SADDLE1 - 300), x(22000), 1, 3000);

		/* ------------------------------------------------------------ the mountain around you */
		// the massif: the mountain itself rising behind the path — Frostmere's Tooth west of the saddle, the Grey Widow east
		MT.massif(W, E, { x0: x(1800), x1: x(u), seed: 141, peaks: [
			[x(3400), 500, 900, 900], [x(5600), 800, 1400, 1200], [x(SADDLE0 - 250), 1500, 1900, 1050],
			[x(SADDLE1 + 250), 1600, 1050, 1900], [x(SADDLE1 + 3600), 900, 1500, 1500], [x(SADDLE1 + 6500), 450, 1400, 1400]] });
		const SM = x((SADDLE0 + SADDLE1) / 2);
		MT.range(W, { xa: SM, ya: B + SADDLE_Y, reach: 30000, px: 0.42, seed: 31, haze: 0.05, hs: 0.8,
			peaks: [[-5200, 400, 900, 700], [-3600, 520, 700, 800], [-1500, 760, 1100, 520], [-300, 300, 400, 400], [1400, 820, 600, 1200], [3300, 570, 800, 900], [5200, 480, 900, 900], [7000, 380, 900, 1000]] });
		MT.range(W, { xa: SM, ya: B + SADDLE_Y, reach: 34000, px: 0.2, seed: 77, haze: 0.28, h0: 0.42, hs: 0.75, tone: [126, 140, 164],
			peaks: [[-8000, 420, 1600, 1400], [-4800, 600, 1500, 1300], [-1800, 700, 1300, 1600], [1600, 740, 1400, 1300], [4800, 600, 1500, 1500], [8200, 480, 1600, 1600]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 300 + i, side: 1 }));
		steps.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 400 + i, side: -1 }));

		/* ------------------------------------------------------------ the foothills */
		district(x(600), 'The Foothills');
		for (const [uu, sp, h] of [[1300, 'boulder-snow0', 170], [1900, 'boulder-snow0', 120], [2300, 'boulder-snow0', 180]]) bush(sp, x(uu), h, { sink: 26 });
		scatter(x(700), x(2450), 170, ['boulder-snow0', 'ice0'], 50, 120, 1407);
		grove(x(600), x(2000), 600, ['dead-snow0'], 260, 360, 1408, { layer: 'back' });
		k.lore(x(2150), 'the mountain', 'The Frostmere Wall', [
			'The mountain fills the sky. Above the foothills its flank goes up in broken cliffs, one over the next, each glazed with ice, each with a snowfield clinging on top — and far above them all, a saddle between two white summits.',
			'There is no path and no footing on that rock. The hunters say only magic gets you up: something that throws you, cliff after cliff. And fire, for the cold at the top.'
		]);
		k.foe('frostWraith', x(1700), { range: 220 });

		/* ------------------------------------------------------------ the flank: what lies on the snowfields */
		const mid = (f, t) => x(f.u0 + (f.u1 - f.u0) * (t == null ? 0.5 : t));
		const [F0, F1, F2, F3, F4] = fields;
		district(x(F0.u0), 'The First Snowfield');
		k.lore(mid(F0, 0.4), 'a piton', 'An iron piton', ['Someone drove a spike into the ice here and tied a rope to it. The rope has been cut — cleanly. Below, the first cliff and the long fall to the foothills.']);
		k.loot('field-pack', mid(F0, 0.72), 'Half buried in the snowfield, a pack that fell from somewhere above: a sealed draught and a little bag of glass beads.', 'frost_draught', { extra: ['ember_crystal'], where: 'the fallen pack' });
		district(x(F1.u0), 'The Long Snowfield');
		k.foe('iceArcher', mid(F1, 0.6), { range: 60, detect: 800, hp: 260 });
		district(x(F2.u0), 'The Hanging Bowl');
		k.campfire(mid(F2, 0.55), E.surf(mid(F2, 0.55)), 'cold');
		k.loot('bowl-cache', mid(F2, 0.68), 'A ring of stones and a buried tin: some earlier party’s cache, re-sealed and marked with a little sun.', 'frost_draught', { extra: ['ember_potion_hp'], where: 'the tin' });
		k.lore(mid(F2, 0.38), 'the frozen climbers', 'The hanging bowl', [
			'Two climbers sit with their backs to a boulder, rimed white. Neither has a staff, a wand or a fire. Their hands are still in their armpits.',
			'Between them, scratched into the ice with a knife: "TOO COLD TO CAST".'
		], { icon: '🪢' });
		bush('boulder-snow0', mid(F2, 0.28), 160, { sink: 20 });
		district(x(F3.u0), 'The High Snowfield');
		k.foe('frostWraith', mid(F3, 0.5), { range: 220, hp: 300 });
		district(x(F4.u0), 'Under the Headwall');
		for (const t of [0.3, 0.75]) bush('ice1', mid(F4, t), 200);

		/* ------------------------------------------------------------ the saddle */
		district(x(SADDLE0), 'The Saddle');
		const sm = (t) => x(SADDLE0 + (SADDLE1 - SADDLE0) * t);
		bld('marker', sm(0.45), { w: 120, h: 220, seed: 1411, snow: true, post: { x: 60, h: 200, w: 56 } }, { key: 'fw-crest' });
		k.lore(sm(0.45) + 60, 'the saddle cairn', 'The saddle of the Frostmere Wall', [
			'A cairn on the col between the peaks, every stone glazed in blue ice. A handful of names. "V." is not among them.',
			'Either side, the summits go on up into the cloud. North, the mountain falls away into white: the snow valley, and over it a storm that never lifts.'
		]);
		for (const t of [0.15, 0.88]) bush('ice1', sm(t), 240);
		k.loot('crest-ice', sm(0.65), 'The ice on the col is clear and blue right through. A shard snaps off in your hand and does not melt: crest ice.', 'crest_ice', { where: 'the col ice', icon: '🧊' });
		k.foe('glacierSentinel', sm(0.8), { range: 120, hp: 1200, name: 'The Saddle Warden' });

		/* ------------------------------------------------------------ the long descent */
		district(x(SADDLE1 + 200), 'The Mountain’s Back');
		scatter(x(SADDLE1 + 200), x(u - 600), 280, ['boulder-snow0', 'ice0'], 50, 140, 1421);
		k.foe('cryoMage', x(SADDLE1 + 2600), { range: 200, hp: 280 });
		k.foe('frostMantis', x(SADDLE1 + 5200), { range: 240, hp: 450 });
		district(x(u - 1800), 'The Moraine');
		k.foe('frostWraith', x(u - 900), { range: 260, hp: 340 });
		k.clearProps([...faces, ...steps].flatMap(f => [x(f.u0), x(f.u1), x((f.u0 + f.u1) / 2)]), 150);

		/* ------------------------------------------------------------ I2: the snow camp */
		district(x(18800), 'The I2 Snow Camp');
		road('tent', x(19300), 160);
		k.warmth(x(19290), E.surf(x(19290)));
		k.junction(x(20000), [{ label: 'The Aurora Fields', way: 'East', to: 'I2_fields', point: 1 }], { snowy: true });
		k.lore(x(19150), 'the snow camp', 'A snow camp', [
			'Someone built a wind-wall of snow blocks here and kept a fire going a long time: the ash is deep. A spare tent, frozen into shape.',
			'Scratched into the ice beside it: an arrow pointing north, and "V. — LIGHTS — NORTH".'
		], { icon: '⛺' });
		for (const uu of [20700, 21100]) bush('ice1', x(uu), 180, { layer: 'back' });
		W.plans = W.plans || {};
		W.plans.frostwall = { X, faces, steps, fields, SADDLE0, SADDLE1, SADDLE_Y, end: u };
	});
})(typeof window !== 'undefined' ? window : globalThis);
