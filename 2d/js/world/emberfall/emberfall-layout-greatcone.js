/* N4–N3 — The Great Cone (848000 – 870000; walking right = north). Column N, rows 4 → 3. A NATURAL LOCK (movement magic).
   Straight on from the Sulphur Climb past the N4 crossroads, up the flank of the great volcano at N3 — the biggest cone
   of Cinder Ridge. Five faces of glazed black rock (620–680 px) with ash fields between them, too steep to stand on (slip
   zone): a plain jump never gets you up a face, from either side. Dropping down is free. At the top, the caldera rim at
   about B−6060, a lava lake below it, the Caldera Warden, and the way east along the High Ridge (N3–O3). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 848000;
		const x = (u) => X + u;
		k.region('greatcone', X, 'The Great Cone', 'N4 — N3', { openStart: true });

		/* ------------------------------------------------------------ the land (see frostwall.js / summit.js) */
		const P = [[0, -2200], [1800, -2200], [3000, -2260], [4000, -2320]];
		let u = 4000, y = -2320;
		const faces = [], fields = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		const field = (run, rise, dip) => {
			const a = u;
			if (dip) P.push([u + run * 0.35, y - rise * 0.5], [u + run * 0.6, y - rise * 0.5 + dip], [u + run, y - rise]);
			else P.push([u + run * 0.5, y - rise * 0.6], [u + run, y - rise]);
			u += run; y -= rise;
			fields.push({ u0: a, u1: u, y });
		};
		climb(640, 71);  field(1500, 120);
		climb(660, 72);  field(1600, 140, 130);       // a hollow of ash
		climb(620, 73);  field(1400, 100);
		climb(680, 74);  field(1500, 120);
		climb(660, 75);                               // the lip
		const RIM0 = u, RIM_Y = y;                    // about −6060
		P.push([u + 800, y - 30], [u + 2200, y - 20], [u + 3800, y + 60], [u + 5200, y + 120]);
		u += 5200; y += 120;
		const ARENA0 = u;
		const ARENA1 = Math.min(u + 2600, 18900);
		P.push([ARENA1, y + 10], [19700, -5800], [21380, -5800]);
		const G = C.G(k, X);
		k.ends(X, B - 2200, B - 5800, { openStart: true, openEnd: true });
		G(P);
		E.rough(x(1800), x(3900), 22, 4701);
		for (const f of fields) E.rough(x(f.u0 + 60), x(f.u1 - 60), 12, 4702 + f.u0);
		E.material(x(0), x(22000), M.ash);
		for (const f of faces) E.material(x(f.u0 - 4), x(f.u1 + 4), M.basalt);
		E.material(x(RIM0), x(RIM0 + 2400), M.basalt);
		E.rockBody(x(2800), x(22000));
		k.slip(x(3800), x(RIM0 + 40));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 1);
		k.heat(x(0), x(RIM0), 0.7, 1500);
		k.heat(x(RIM0), x(22000), 1.1, 600);
		k.smog(x(RIM0 - 1500), x(22000), 0.5);
		W.plans = W.plans || {};
		W.plans.greatcone = { X, faces, steps: [], fields, RIM0, RIM_Y, ARENA0 };

		/* ------------------------------------------------------------ the mountain */
		MT.massif(W, E, { x0: x(2600), x1: x(RIM0 + 3000), seed: 4711, snow: false, lava: true, tone: [54, 42, 40], hazeCol: '150,90,64', peaks: [
			[x(fields[0].u0 + 700), 600, 1000, 900], [x(fields[2].u0 + 600), 900, 1200, 1000], [x(RIM0 - 300), 1300, 1600, 1200]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 4720 + i, side: 1, hot: true }));
		// the far side of the caldera, and the range to the north beyond it
		MT.range(W, { xa: x(RIM0 + 6000), ya: B - 6400, reach: 26000, px: 0.3, seed: 4731, haze: 0.18, h0: 0.42, hs: 0.5, snow: false, lava: true, tone: [66, 54, 52], hazeCol: '150,100,80',
			peaks: [[-7000, 420, 1200, 1200], [-3000, 560, 1200, 1100], [1000, 480, 1100, 1300], [5000, 380, 1300, 1300]] });
		MT.range(W, { xa: x(RIM0 + 6000), ya: B - 6600, reach: 34000, px: 0.16, seed: 4733, haze: 0.32, h0: 0.42, hs: 0.7, tone: [126, 140, 164],
			peaks: [[-9000, 520, 1600, 1400], [-4000, 700, 1500, 1300], [1000, 760, 1300, 1600], [6000, 640, 1400, 1300]] });
		// the lava lake glowing up out of the caldera (soft, no hard edges), and the plume rolling off it
		W.backStructs = W.backStructs || [];
		W.backStructs.push({ x0: x(RIM0 - 800), x1: x(22600), draw(ctx, cam, t) {
			const a = x(RIM0 + 1600) - cam.x, b = x(21000) - cam.x, rimY = B + RIM_Y - cam.y;
			if (b < -400 || a > ctx.canvas.width + 400) return;
			ctx.save();
			const A = 0.5 + 0.12 * Math.sin(t * 1.1);
			const cx = (a + b) / 2, rx = (b - a) / 2 + 400, ry = 340;
			ctx.translate(cx, rimY + 160); ctx.scale(1, ry / rx);
			const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
			g.addColorStop(0, 'rgba(255,120,36,' + A.toFixed(3) + ')');
			g.addColorStop(0.5, 'rgba(255,100,30,' + (A * 0.4).toFixed(3) + ')');
			g.addColorStop(1, 'rgba(255,90,20,0)');
			ctx.fillStyle = g;
			ctx.fillRect(-rx, -rx, rx * 2, rx);
			ctx.restore();
			if (FF && FF.plume) FF.plume(ctx, cx, rimY + 60, 1.7, t, 1);
		} });

		/* ------------------------------------------------------------ the foot */
		district(x(600), 'Under the Great Cone');
		scatter(x(-800), x(3700), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 4741, { char: true });
		k.clearProps([x(4000)], 300);
		k.lore(x(2200), 'the cone', 'The Great Cone', [
			'North of the crossroads the great volcano goes up in faces of black glass, one above the next, with ash lying grey in the hollows between. Its smoke covers half the sky.',
			'There is no path. The rock is glazed smooth and gives no footing. Only something that throws you — magic — would get you up it, face after face.'
		]);
		k.foe('fireSprite', x(1500), { range: 240, hp: 280 });

		/* ------------------------------------------------------------ the flank */
		const mid = (f, tt) => x(f.u0 + (f.u1 - f.u0) * (tt == null ? 0.5 : tt));
		const [F0, F1, F2, F3] = fields;
		district(x(F0.u0), 'The Glass Steps');
		k.foe('imp', mid(F0, 0.6), { range: 200, hp: 420 });
		district(x(F1.u0), 'The Ash Bowl');
		if (FF && FF.spout) FF.spout(W, { x: mid(F1, 0.5), y: E.surf(mid(F1, 0.5)), p: 5.2, o: 1.4, h: 320, w: 62 });
		k.loot('gc-bowl', mid(F1, 0.72), 'Half buried in the ash of the bowl, a miner’s tin with the lid rusted on: two Cooling Draughts and a lump of vent glass.', 'cool_draught', { extra: ['cool_draught', 'vent_glass'], where: 'the tin' });
		district(x(F2.u0), 'The Smoking Shelf');
		C.vent(k, X, F2.u0 + 700);
		k.foe('fireSprite', mid(F2, 0.4), { range: 200, hp: 300 });
		district(x(F3.u0), 'The Last Shelf');
		k.foe('emberMage', mid(F3, 0.6), { range: 220, hp: 520 });

		/* ------------------------------------------------------------ the caldera rim, N3 */
		district(x(RIM0), 'The Caldera Rim');
		k.lore(x(RIM0 + 500), 'the rim', 'The caldera', [
			'You come over the lip and the mountain opens under you: a bowl a mile wide, its floor a lake of lava crusted black and splitting into bright seams, breathing heat up the walls.',
			'The rim runs on east, broken and smoking. Something big has worn a path along it.'
		]);
		C.vent(k, X, RIM0 + 1600);
		k.foe('imp', x(RIM0 + 2400), { range: 200, hp: 420 });
		district(x(ARENA0), 'The Warden’s Ground');
		const AP = ARENA0 + (ARENA1 - ARENA0) * 0.4;
		C.lavaPool(k, X, AP, 220, 80, {});
		if (FF && FF.spout) FF.spout(W, { x: x(AP), y: E.surf(x(AP)) + 20, p: 4.4, o: 0.5, h: 300, w: 70 });
		k.foe('magmaGolem', x(ARENA0 + (ARENA1 - ARENA0) * 0.8), { range: 420, hp: 2400, name: 'The Caldera Warden' });
		k.loot('caldera-core', x(ARENA1 - 200), 'Where the Warden stood, the rock has run and set again around something denser: a core of the crater floor, still soft-hot inside.', 'caldera_core', { where: 'the rock', icon: '🌋' });
		district(x(18600), 'N3');
		bld('marker', x(19400), { w: 110, h: 200, seed: 4751, stones: [{ x: 55, w: 56, h: 180, lean: -0.02, glyph: 'ᛞ' }] }, { key: 'gc-cairn' });
		k.lore(x(19460), 'the cairn', 'The rim cairn', ['A cairn on the highest point of the rim, glass-topped like the temple’s. East, the rim narrows into a ridge running toward the Dragonfall Cliffs. South, a long way down, the N4 crossroads.']);
		k.junction(x(20100), [{ label: 'The High Ridge (the bones · the Dragonfall Cliffs)', way: 'East', to: 'N3_row', point: 1 }]);
	});
})(typeof window !== 'undefined' ? window : globalThis);
