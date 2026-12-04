/* N6–N5 — The Crater Road (804000 – 826000; walking right = north). Cinder Ridge, column N.
   Cinder Ridge's arc runs right along this line, so the road climbs the volcano itself: up the south flank from N6
   past steaming vents and cooled flows, through the Smoke Gate (a notch where the plume rolls over), onto the crater
   rim ~2000 px above N6, where you look down into the lava lake — then down the far side along the ridge to N5
   under CinderWatch. Walkable all the way (the volcano is dangerous, not locked); the heat is strongest on the rim. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, road, district, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 804000;
		const x = (u) => X + u;
		k.region('craterroad', X, 'The Crater Road', 'N6 — N5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1200, B - 1800, { openEnd: true });
		G([
			[620, -1200], [2000, -1240], [3400, -1400], [4600, -1560], [5800, -1760],
			[6800, -1900], [7800, -2060], [8800, -2260],      // the Smoke Gate
			[9600, -2440], [10400, -2700], [11000, -2980], [11600, -3200],
			// THE RIM: a broad lip of black rock over the crater
			[12200, -3260], [14000, -3280],
			// down the north side, along the ridge
			[15000, -3040], [16000, -2800], [17000, -2520], [18000, -2240], [18800, -2000], [19400, -1840], [19800, -1800], [21380, -1800]
		]);
		E.rough(x(1800), x(11400), 24, 3201);
		E.rough(x(14200), x(19400), 24, 3202);
		E.material(x(0), x(22000), M.ash);
		for (const [a, b] of [[5400, 8000], [9400, 15000], [16400, 18000]]) E.material(x(a), x(b), M.basalt);
		E.rockBody(x(1000), x(21000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		C.volcano(k, x(22000), B - 900, { reach: 48000, span: 12000, big: 0.55, peak: 0, cone: false });
		k.ash(x(0), x(22000), 1);
		k.smog(x(5600), x(9600), 0.9);      // the Smoke Gate
		k.smog(x(11000), x(15000), 0.5);
		k.heat(x(1000), x(11000), 0.7, 1500);
		k.heat(x(11000), x(15000), 1.4, 600);
		for (const u of [3900, 7300, 16700]) C.vent(k, X, u);
		// the crater: on the far side of the rim, a lake of lava far below, glowing up through the smoke
		// the crater's own plume, rolling up out of it just behind the rim
		W.backStructs = W.backStructs || [];
		W.backStructs.push({ x0: x(10500), x1: x(16000), draw(ctx, cam, t, vw, vh) {
			if (global.EmberfallFire) global.EmberfallFire.plume(ctx, x(13100) - cam.x, E.surf(x(13100)) - cam.y + 40, 1.6, t, 1);
		} });
		W.backStructs = W.backStructs || [];
		W.backStructs.push({ x0: x(11400), x1: x(14800), draw(ctx, cam, t, vw, vh) {
			const a = x(11800) - cam.x, b = x(14400) - cam.x, rimY = E.surf(x(13000)) - cam.y;
			if (b < -100 || a > vw + 100) return;
			ctx.save();
			const A = 0.5 + 0.1 * Math.sin(t * 1.3);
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
		} });
		MT.massif(W, E, { x0: x(1500), x1: x(20500), seed: 321, snow: false, lava: true, tone: [58, 46, 44], hazeCol: '150,90,64',
			peaks: [[x(4800), 600, 1400, 1200], [x(9800), 1000, 1300, 900], [x(15600), 900, 900, 1400], [x(19400), 700, 1300, 1300]] });

		district(x(600), 'The South Flank');
		k.junction(x(640), [{ label: 'The N6 Flank (Ember Flats · Lava Steps)', way: 'East & West', to: 'N6_row', point: -1 }]);
		scatter(x(800), x(11000), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 3211, { char: true });
		k.lore(x(1700), 'the road up', 'The Crater Road', ['A road the Pyre Circle cut up the mountain, marked with cairns of black stone. It goes all the way to the rim. Nobody goes there twice.']);
		k.foe('fireSprite', x(4600), { range: 240, hp: 140 });

		district(x(6600), 'The Smoke Gate');
		k.lore(x(7600), 'the smoke gate', 'The Smoke Gate', ['Here the plume rolls over a notch in the slope and comes down across the road as a warm grey river. Breathe through your sleeve. Walk fast.']);
		k.foe('imp', x(9400), { range: 240, hp: 220 });

		district(x(11800), 'The Crater Rim');
		bld('marker', x(12600), { w: 110, h: 200, seed: 3221, stones: [{ x: 55, w: 56, h: 170, lean: 0.02, glyph: 'ᛞ' }] }, { key: 'cr-cairn' });
		k.lore(x(12700), 'the rim', 'The crater rim', [
			'The ground ends. Below, so far down the heat comes up in waves you can see, the crater holds a lake of lava, skinned black and splitting into bright cracks that close and open again.',
			'The whole mountain seems to breathe. Every few heartbeats the lake heaves, and the air above it shimmers gold.'
		]);
		k.loot('rim-glass', x(13600), 'On the very lip of the crater, a bubble of glass blown by the mountain and cooled in the air, red and gold all through.', 'vent_glass', { where: 'the lip', icon: '🔥' });
		k.foe('emberMage', x(13200), { range: 180, hp: 240, name: 'Rim-Watcher' });

		district(x(14800), 'The Ridge Down');
		scatter(x(14800), x(19800), 300, ['rock3', 'boulder1'], 60, 140, 3231, { char: true });
		k.foe('cinderBeetle', x(17200), { range: 240, hp: 420 });
		district(x(19000), 'Under CinderWatch');
		k.junction(x(20100), [{ label: 'CinderWatch (Cinder Flank · Glass Road)', way: 'East & West', to: 'N5_row', point: 1 }]);
		void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
