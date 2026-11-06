/* J3–J2 — The Rimefang Col (122000 – 144000; walking right = north). THE EAST CROSSING — the harder lock.
   The old kings' stair once climbed this mountain; the mountain shrugged it off. From the broken foot of the stair the
   Rimefang goes up in five cliff faces of broken, slanted rock (710–730 px), with gale-swept snowfields between them,
   to a notch ~4700 px above J3 between the West Fang and the East Fang. Steep rock gives no footing (slip zone): you
   need a jump plus a launch of about Power 8, or chained launches, for every face, and the gale (kit.gale) shoves you
   back off the snowfields. The notch is the coldest place in the world. North of it, the mountain's back falls to the
   snow valley in snow slopes and broken rock steps (each ≤ 280 px, jumpable back up), into the blizzard and the J2
   ice-shelter. Runs straight on (no transition) from the Shattered Stair and into the Lights' Edge. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, district, scatter } = k;
		const MT = global.EmberfallMountains;
		const X = 122000;
		const x = (u) => X + u;
		k.region('rimefang', X, 'The Rimefang Col', 'J3 — J2', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land, built as we go */
		const P = [[620, -2900], [1100, -2930], [1500, -2990], [2000, -3060]];
		let u = 2000, y = -3060;
		const faces = [], steps = [], fields = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed, min: 2, max: 7 }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		const field = (run, rise, dip) => {
			const a = u;
			if (dip) P.push([u + run * 0.35, y - rise * 0.5], [u + run * 0.6, y - rise * 0.5 + dip], [u + run, y - rise]);
			else P.push([u + run * 0.5, y - rise * 0.6], [u + run, y - rise]);
			u += run; y -= rise;
			fields.push({ u0: a, u1: u, y });
		};
		const drop = (fall, seed) => { const f = MT.face(u, y, y + fall, { seed, min: 1.9, max: 5 }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); steps.push({ u0: u, u1: f.end, lo: y + fall, hi: y }); u = f.end; y += fall; };
		const slope = (run, fall) => { P.push([u + run * 0.5, y + fall * 0.45], [u + run, y + fall]); u += run; y += fall; };

		climb(720, 21);  field(900, 150);
		climb(730, 22);  field(1000, 120, 140);      // the gullet: a couloir that dips under the next face
		climb(710, 23);  field(900, 180);
		climb(725, 24);  field(800, 160);
		climb(720, 25);                              // the notch wall
		const NOTCH0 = u;
		P.push([u + 300, y - 20], [u + 800, y - 40], [u + 1300, y - 10]);
		u += 1300; y -= 10;
		const NOTCH1 = u, NOTCH_Y = y;
		const DROPS = [[700, 280], [800, 260], [700, 280], [900, 270], [800, 280], [700, 260], [900, 280], [800, 270], [700, 260]];
		const RESERVE = 140;
		const stepFall = DROPS.reduce((a, d) => a + d[1], 0);
		const runSum = DROPS.reduce((a, d) => a + d[0], 0);
		const slopeFall = (-2500 - y) - stepFall - RESERVE;
		DROPS.forEach(([run, fall], i) => { slope(run, slopeFall * run / runSum); drop(fall, 60 + i); });
		const runOut = Math.max(1200, 18400 - u);
		P.push([u + runOut * 0.3, y + RESERVE * 0.5], [u + runOut * 0.6, y + RESERVE * 0.4], [u + runOut, -2500]);
		u += runOut; y = -2500;
		P.push([21380, -2500]);
		const G = (pts) => E.ground(pts.map(([uu, yy, m]) => m ? [x(uu), B + yy, m] : [x(uu), B + yy]));
		k.ends(X, B - 2900, B - 2500, { openStart: true, openEnd: true });
		G(P);
		E.rough(x(1100), x(1990), 26, 1501);
		for (const f of fields) E.rough(x(f.u0 + 60), x(f.u1 - 60), 14, 1502 + f.u0);
		E.material(x(0), x(22000), M.deep);
		E.material(x(0), x(1000), M.snow);      // the snow of the stair road below
		E.material(x(1100), x(2000), M.flag);   // the broken foot of the King's Stair
		for (const f of faces.concat(steps)) E.material(x(f.u0 - 4), x(f.u1 + 4), M.rock);
		E.rockBody(x(1000), x(u));
		k.slip(x(1900), x(u));
		E.zone(x(0), x(2000), 'alpine', 1, 1);
		E.zone(x(2000), x(22000), 'glacial', 1, 1);
		k.wind(x(1000), x(NOTCH1 + 2000), 1);
		// the gale through the notch: hardest on the snowfields between the faces
		for (const f of fields) k.gale(x(f.u0 + 10), x(f.u1), 2.4);
		k.gale(x(NOTCH0), x(NOTCH1), 2);
		k.cold(x(faces[1].u0), x(faces[4].u0), 1.6, 1200);
		k.cold(x(faces[4].u0), x(NOTCH1 + 1500), 4, 300);
		k.cold(x(NOTCH1 + 1500), x(22000), 0.7);
		k.crest(x(NOTCH0), x(NOTCH1), B + NOTCH_Y + 120, 'The Rimefang notch');
		k.blizzard(x(NOTCH1 - 300), x(22000), 1, 3000);

		/* ------------------------------------------------------------ the mountain around you */
		// the West Fang and the East Fang, the two tallest summits of the range, either side of the notch
		MT.massif(W, E, { x0: x(1400), x1: x(u), seed: 153, peaks: [
			[x(3000), 600, 900, 900], [x(5200), 900, 1300, 1100], [x(NOTCH0 - 200), 1700, 1600, 1000],
			[x(NOTCH1 + 200), 1800, 1000, 1700], [x(NOTCH1 + 3800), 1000, 1500, 1500], [x(NOTCH1 + 6800), 500, 1400, 1400]] });
		const NM = x((NOTCH0 + NOTCH1) / 2);
		MT.range(W, { xa: NM, ya: B + NOTCH_Y, reach: 30000, px: 0.42, seed: 53, haze: 0.05, hs: 0.8,
			peaks: [[-5600, 440, 900, 800], [-3800, 560, 800, 700], [-1300, 860, 900, 380], [0, 280, 300, 300], [1200, 900, 380, 1000], [3200, 620, 900, 800], [5300, 520, 800, 900], [7200, 420, 900, 900]] });
		MT.range(W, { xa: NM, ya: B + NOTCH_Y, reach: 34000, px: 0.2, seed: 91, haze: 0.28, h0: 0.42, hs: 0.75, tone: [126, 140, 164],
			peaks: [[-8200, 440, 1500, 1500], [-5000, 640, 1400, 1400], [-1800, 760, 1500, 1500], [1800, 700, 1500, 1500], [5200, 640, 1500, 1500], [8400, 480, 1500, 1500]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 500 + i, side: 1 }));
		steps.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 600 + i, side: -1 }));

		/* ------------------------------------------------------------ the foot of the Col */
		district(x(600), 'The Foot of the Col');
		for (const [uu, r] of [[1250, 0.08], [1450, -0.05], [1700, 0.12]]) bush('boulder-snow0', x(uu), 100, { sink: 14, rot: r });
		k.lore(x(1600), 'the broken stair', 'The end of the King’s Stair', [
			'The last steps of the old stair end against the rock in mid-flight, as if the mountain had simply grown over them.',
			'Above, the Rimefang goes up in broken cliffs toward a notch between two fangs of rock, so high it is lost in the cloud. The wind coming down out of it never stops.'
		]);
		k.foe('iceArcher', x(1100), { range: 80, detect: 760 });

		/* ------------------------------------------------------------ the snowfields */
		const mid = (f, t) => x(f.u0 + (f.u1 - f.u0) * (t == null ? 0.5 : t));
		const [F0, F1, F2, F3] = fields;
		district(x(F0.u0), 'The Gale Snowfield');
		k.lore(mid(F0, 0.5), 'the rope', 'A frozen rope', ['A rope hangs down the next cliff from somewhere far above, frozen as stiff as a pole. It snaps when you touch it.']);
		k.loot('field-kit', mid(F0, 0.75), 'Wedged in the snow: a climber’s kit-bag, burst open. One Warming Draught is still whole.', 'frost_draught', { where: 'the kit-bag' });
		district(x(F1.u0), 'The Gullet');
		k.campfire(mid(F1, 0.6), E.surf(mid(F1, 0.6)), 'cold');
		k.lore(mid(F1, 0.72), 'the last camp', 'A last camp', [
			'A hollow scraped in the snow at the bottom of the gullet. A cold fire-ring, a grey cloak folded as a pillow, and a journal, its last page facing up:',
			'"Two more cliffs. My hands won’t make the shape of the spell any more. If I can light a fire I can do it. If I can light a fire. — V."'
		], { icon: '📓' });
		k.loot('v-cloak', mid(F1, 0.85), 'Under the grey cloak, wrapped in it to keep the cold off: a lens of aurora glass, and a letter addressed to "Tamsin, at the Traverse".', 'aurora_glass', { where: 'the cloak', icon: '🧥' });
		k.foe('frostWraith', mid(F1, 0.3), { range: 200, hp: 300 });
		district(x(F2.u0), 'The Shattered Snowfield');
		for (const t of [0.3, 0.7]) bush('ice1', mid(F2, t), 210);
		district(x(F3.u0), 'Under the Notch');
		k.foe('iceArcher', mid(F3, 0.5), { range: 40, detect: 800, hp: 300 });

		/* ------------------------------------------------------------ the notch */
		district(x(NOTCH0), 'The Rimefang Notch');
		const nm = (t) => x(NOTCH0 + (NOTCH1 - NOTCH0) * t);
		for (const t of [0.12, 0.9]) bush('ice1', nm(t), 280);
		bld('marker', nm(0.45), { w: 140, h: 260, seed: 1511, snow: true, post: { x: 70, h: 230, w: 60 } }, { key: 'rf-crest' });
		k.lore(nm(0.45) + 70, 'the notch post', 'The Rimefang notch', [
			'The wind is a solid thing here. A single stone post, the last of the kings’ waymarks, cut with a crown and the words "THE KING WENT UP".',
			'The Fangs stand either side, too steep to hold snow. North, the mountain falls away into a white roar: the valley, buried in a storm that never stops.'
		]);
		k.loot('notch-ice', nm(0.66), 'In the lee of the post the ice is old and clear, full of trapped light. You prise a shard free.', 'crest_ice', { where: 'the old ice', icon: '🧊' });
		k.foe('glacierSentinel', nm(0.8), { range: 110, hp: 1600, name: 'The Notch Warden' });

		/* ------------------------------------------------------------ the north side, down to J2 */
		district(x(NOTCH1 + 200), 'The Windward Snows');
		scatter(x(NOTCH1 + 200), x(u - 600), 300, ['boulder-snow0', 'ice0'], 50, 140, 1521);
		k.foe('frostMantis', x(NOTCH1 + 2400), { range: 260, hp: 480 });
		k.foe('cryoMage', x(NOTCH1 + 5200), { range: 200, hp: 300 });
		district(x(u - 1600), 'The Glacier Snout');
		k.foe('frostWraith', x(u - 800), { range: 260, hp: 340 });
		k.clearProps([...faces, ...steps].flatMap(f => [x(f.u0), x(f.u1), x((f.u0 + f.u1) / 2)]), 150);

		/* ------------------------------------------------------------ J2: the ice-shelter */
		district(x(18600), 'The J2 Ice-Shelter');
		bld('shelter', x(19100), { w: 320, h: 170, seed: 1531, snow: true }, { key: 'rf-shelter' });
		k.campfire(x(19600), E.surf(x(19600)));
		k.junction(x(20000), [{ label: 'The Aurora Fields', way: 'West', to: 'J2_fields', point: -1 }], { snowy: true });
		k.lore(x(19250), 'the shelter', 'An ice-shelter', ['A half-dome of snow blocks with a windbreak of old shields — the kings’ shields, the crowns on them almost worn away. Inside, a fire that someone tends, though there is no one here.'], { icon: '🛖' });
		W.plans = W.plans || {};
		W.plans.rimefang = { X, faces, steps, fields, NOTCH0, NOTCH1, NOTCH_Y, end: u };
	});
})(typeof window !== 'undefined' ? window : globalThis);
