/* N4–O4 — The Summit (1050000 – 1072000; walking right = east). Row 4. A NATURAL LOCK (movement magic).
   Straight on from the Temple Arc at N4, the road meets the foot of the second volcano and goes over the top of it:
   four faces of broken black rock (580–640 px each) with ash fields between them, up to the crater rim ~3000 px above
   N4 — then down the cone's east side in five sheer drops (each too tall to jump back up) and ash slopes to the O4
   shoulder, where the Shoulder Road ends. Steep rock gives no footing (slip zone): a plain jump never gets you up a
   face. You need movement magic, as on the Frostmere crossings — from either side. Dropping down is always free.
   On the rim: the crater's lava lake below, its keeper, and the Crater Heart. Hot, but not a heat lock. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 1050000;
		const x = (u) => X + u;
		k.region('summit', X, 'The Summit', 'N4 — O4', { openStart: true });

		/* ------------------------------------------------------------ the land, built as we go (see frostwall.js) */
		const P = [[0, -2200], [1600, -2200], [2600, -2260], [3200, -2330], [3600, -2380]];
		let u = 3600, y = -2380;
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

		climb(600, 51);  field(1200, 120);
		climb(640, 52);  field(1300, 160, 120);      // a hollow in the ash
		climb(600, 53);  field(1100, 100);
		climb(620, 54);                              // the lip
		const RIM0 = u;
		P.push([u + 500, y - 40], [u + 1300, y - 60], [u + 2000, y - 50], [u + 2500, y - 20]);      // the crater rim
		u += 2500; y -= 20;
		const RIM1 = u, RIM_Y = y;
		// the east side: sheer drops (too tall to jump back up) and ash slopes, landing on the O4 shoulder at B−1600
		const DROPS = [[900, 600], [1000, 620], [900, 600], [1000, 600], [900, 580]];
		const RESERVE = 120;
		const stepFall = DROPS.reduce((a, d) => a + d[1], 0);
		const runSum = DROPS.reduce((a, d) => a + d[0], 0);
		const slopeFall = (-1600 - y) - stepFall - RESERVE;
		DROPS.forEach(([run, fall], i) => { slope(run, slopeFall * run / runSum); drop(fall, 60 + i); });
		const runOut = Math.max(900, 19400 - u);
		P.push([u + runOut * 0.4, y + RESERVE * 0.5], [u + runOut, -1600]);
		u += runOut; y = -1600;
		P.push([21380, -1600]);
		const G = (pts) => E.ground(pts.map(([uu, yy, m]) => m ? [x(uu), B + yy, m] : [x(uu), B + yy]));
		k.ends(X, B - 2200, B - 1600, { openStart: true });
		G(P);
		E.rough(x(1600), x(3500), 22, 4301);
		for (const f of fields) E.rough(x(f.u0 + 60), x(f.u1 - 60), 12, 4302 + f.u0);
		E.material(x(0), x(22000), M.ash);
		for (const f of faces.concat(steps)) E.material(x(f.u0 - 4), x(f.u1 + 4), M.basalt);
		E.material(x(RIM0), x(RIM1), M.basalt);
		E.rockBody(x(2600), x(u));
		k.slip(x(3400), x(u));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 1);
		k.heat(x(0), x(RIM0), 0.7, 1500);
		k.heat(x(RIM0), x(RIM1), 1.2, 400);
		k.heat(x(RIM1), x(22000), 0.6, 1500);
		k.smog(x(RIM0 - 1500), x(RIM1 + 1500), 0.5);
		W.plans = W.plans || {};
		W.plans.summit = { X, faces, steps, fields, RIM0, RIM1, RIM_Y, end: u };

		/* ------------------------------------------------------------ the mountain around you */
		MT.massif(W, E, { x0: x(2400), x1: x(u), seed: 431, snow: false, lava: true, tone: [56, 44, 42], hazeCol: '150,90,64', peaks: [
			[x(5200), 500, 1000, 900], [x(RIM0 - 250), 1100, 1600, 1000], [x(RIM1 + 250), 1200, 1000, 1700], [x(RIM1 + 4200), 600, 1500, 1500]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 500 + i, side: 1, hot: true }));
		steps.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 600 + i, side: -1, hot: true }));
		// the crater: a lava lake glowing up from below the rim, and the cone's plume rolling out of it
		W.backStructs = W.backStructs || [];
		W.backStructs.push({ x0: x(RIM0 - 600), x1: x(RIM1 + 600), draw(ctx, cam, t) {
			const a = x(RIM0 + 200) - cam.x, b = x(RIM1 - 200) - cam.x, rimY = B + RIM_Y - cam.y;
			if (b < -200 || a > ctx.canvas.width + 200) return;
			ctx.save();
			const A = 0.55 + 0.12 * Math.sin(t * 1.2);
			// a soft oval of light welling up from the crater (no hard edges)
			const cx = (a + b) / 2, rx = (b - a) / 2 + 300, ry = 300;
			ctx.translate(cx, rimY + 40); ctx.scale(1, ry / rx);
			const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
			g.addColorStop(0, 'rgba(255,120,36,' + (A).toFixed(3) + ')');
			g.addColorStop(0.5, 'rgba(255,100,30,' + (A * 0.45).toFixed(3) + ')');
			g.addColorStop(1, 'rgba(255,90,20,0)');
			ctx.fillStyle = g;
			ctx.fillRect(-rx, -rx, rx * 2, rx);
			ctx.restore();
			if (FF && FF.plume) FF.plume(ctx, (a + b) / 2, rimY + 30, 1.4, t, 1);
		} });
		global.EmberfallMountains.range(W, { xa: x(RIM1), ya: B - 5400, reach: 24000, px: 0.3, seed: 441, haze: 0.2, h0: 0.42, hs: 0.5, snow: false, tone: [70, 58, 56], hazeCol: '150,100,80',
			peaks: [[-8000, 400, 1200, 1200], [-4000, 520, 1200, 1200], [0, 460, 1200, 1200], [4000, 540, 1200, 1200], [8000, 420, 1200, 1200]] });

		/* ------------------------------------------------------------ the foot */
		district(x(600), 'The Foot of the Cone');
		scatter(x(-800), x(3300), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 4311, { char: true });
		k.clearProps([x(3600)], 300);
		k.lore(x(2200), 'the cone', 'The cone', [
			'The second volcano goes straight up from here in faces of black rock, each one glazed and crumbling, with grey ash lying in the hollows between. Smoke pours off the top.',
			'There is no path. The rock gives no footing; you would slide straight off it. Only something that throws you — magic — would get you up, face after face.'
		]);
		k.foe('fireSprite', x(1400), { range: 240, hp: 240 });

		/* ------------------------------------------------------------ the flank */
		const mid = (f, tt) => x(f.u0 + (f.u1 - f.u0) * (tt == null ? 0.5 : tt));
		const [F0, F1, F2] = fields;
		district(x(F0.u0), 'The First Ash Field');
		k.foe('imp', mid(F0, 0.6), { range: 200, hp: 380 });
		district(x(F1.u0), 'The Ash Hollow');
		k.loot('hollow-bones', mid(F1, 0.55), 'In the hollow, the bones of something big that tried this before you, and a pouch still tied to its collar: a cooling draught and two shards.', 'cool_draught', { extra: ['obsidian_shard', 'obsidian_shard'], where: 'the pouch' });
		if (FF && FF.spout) FF.spout(W, { x: mid(F1, 0.48), y: E.surf(mid(F1, 0.48)), p: 5, o: 1, h: 300, w: 60 });
		district(x(F2.u0), 'The High Ash');
		k.foe('fireSprite', mid(F2, 0.5), { range: 200, hp: 260 });

		/* ------------------------------------------------------------ the rim */
		district(x(RIM0), 'The Crater Rim');
		const rm = (tt) => x(RIM0 + (RIM1 - RIM0) * tt);
		bld('marker', rm(0.3), { w: 110, h: 200, seed: 4321, stones: [{ x: 55, w: 56, h: 180, lean: 0.02, glyph: 'ᛞ' }] }, { key: 'sm-cairn' });
		k.lore(rm(0.3) + 60, 'the rim', 'The crater rim', [
			'You stand on the lip of the cone. Below, much further than you want, the crater holds a lake of lava, black-skinned and splitting into bright seams.',
			'East, under the smoke, the O4 shoulder and the Shoulder Road; beyond them, the Observatory’s one lit window. West, the arc, the temple, and the long road home.'
		]);
		k.foe('emberMage', rm(0.6), { range: 260, hp: 1400, name: 'The Crater Keeper' });
		k.foe('imp', rm(0.45), { range: 160, hp: 380 });
		k.loot('crater-heart', rm(0.82), 'Right on the lip, a knot of glass the mountain blew out of itself and let cool in the air: red and gold, with a light moving slowly in it like a pulse.', 'crater_heart', { where: 'the lip', icon: '❤️‍🔥' });

		/* ------------------------------------------------------------ the east side, O4 */
		district(x(RIM1), 'The East Face');
		district(x(19000), 'The O4 Shoulder');
		scatter(x(19000), x(21300), 300, ['rock3', 'boulder1'], 60, 140, 4331, { char: true });
		k.junction(x(20100), [{ label: 'The Shoulder Road (the old lookout · the Obsidian Run)', way: 'South', to: 'Oc_4', point: -1 }, { label: 'The Dragonfall Cliffs (no path)', way: 'North', to: 'Oc_3', point: 1 }]);
		k.lore(x(20700), 'the end', 'The O4 shoulder', ['The cone’s eastern foot. Behind you its drops go up like the steps of a giant’s stair, too tall for anything but magic. North, the Dragonfall Cliffs are no kinder.']);
	});
})(typeof window !== 'undefined' ? window : globalThis);
