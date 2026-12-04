/* L4–M4 — The Scald Road (1006000 – 1028000; walking right = east). Row 4.
   Straight on from Steamhollow past the L4 crossroads: out of the steam and up onto the western volcano arc. Scalding
   springs and a geyser gully first, then the steam thins into smoke, the grass dies, the earth turns to ash and black
   rock, and the first lava sits in a pit by the road. Ends at the M4 crossroads on the arc. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, road, district, grove, scatter } = k;
		const C = global.EmberfallCinder;
		const FF = global.EmberfallFire;
		C.items(k);
		const X = 1006000;
		const x = (u) => X + u;
		k.region('scaldroad', X, 'The Scald Road', 'L4 — M4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1300, B - 1900, { openStart: true, openEnd: true });
		G([
			[0, -1300], [1800, -1300], [3000, -1340], [4200, -1380],     // the scalding springs
			[5000, -1400], [5400, -1340], [6800, -1330], [7200, -1420],  // the geyser gully (a dip)
			[8400, -1500], [9600, -1580], [10800, -1640],                // the dying grass
			[12000, -1700], [13200, -1760], [14400, -1800],              // the ash
			[15600, -1840], [16800, -1860], [18000, -1880], [19400, -1900], [22000, -1900]
		]);
		E.rough(x(2000), x(4800), 18, 4101);
		E.rough(x(7600), x(19000), 22, 4102);
		C.stream(k, X, 2400, 260, 70, { hot: true, flow: 0.5 });
		const pit = C.lavaPool(k, X, 15600, 520, 150, { flow: 0 });
		E.material(x(0), x(22000), M.ash);
		E.material(x(0), x(5000), M.meadow);
		E.material(x(5000), x(8400), M.rock);
		E.material(x(8400), x(10800), M.dry);
		E.material(x(14800), x(17000), M.basalt);
		E.rockBody(x(4800), x(22000));
		E.zone(x(0), x(5000), 'pine', 0, 0);
		E.zone(x(5000), x(10000), 'scorch', 0, 0);
		E.zone(x(10000), x(22000), 'ember', 0, 0);
		k.smog(x(0), x(8400), 0.45, { steam: true });
		k.smog(x(11000), x(18000), 0.35);
		k.ash(x(9000), x(22000), 0.6);
		k.heat(x(10000), x(22000), 0.55, 1500);
		C.steam(k, x(4800), x(7400), () => E.surf(x(6000)) + 20);
		if (FF && FF.spout) {
			FF.spout(W, { x: x(5600), y: E.surf(x(5600)), p: 4.4, o: 0.6, h: 300, w: 58, water: true });
			FF.spout(W, { x: x(6300), y: E.surf(x(6300)), p: 5.2, o: 2.9, h: 340, w: 62, water: true });
			FF.spout(W, { x: x(15860), y: pit.y, p: 6, o: 1.5, h: 260, w: 64 });
		}
		for (const u of [12400, 18200]) C.vent(k, X, u);
		global.EmberfallMountains.range(W, { xa: x(16000), ya: B - 4600, reach: 24000, px: 0.35, seed: 411, haze: 0.14, h0: 0.46, hs: 0.45, snow: false, tone: [72, 62, 60], hazeCol: '150,100,80',
			peaks: [[-8000, 380, 900, 900], [-5000, 520, 900, 900], [-2000, 640, 900, 800], [1000, 700, 1000, 900], [4000, 560, 900, 1000], [7000, 420, 1000, 1000]] });

		district(x(600), 'East of Steamhollow');
		grove(x(-1000), x(4600), 420, ['birch0', 'pine1', 'spruce0'], 360, 480, 4111, { layer: 'back' });
		scatter(x(-1000), x(4600), 200, ['fern0', 'reeds0', 'bush2'], 50, 110, 4112);
		k.lore(x(1800), 'the springs', 'The scalding springs', ['A sign, much repaired: "THESE ARE NOT THE BATHS. THESE WILL BOIL YOU. — THE BATHKEEPER".']);

		district(x(5000), 'The Geyser Gully');
		k.foe('mossWraith', x(6900), { range: 220, hp: 400, name: 'Steam Wraith' });

		district(x(8400), 'The Dying Grass');
		C.charGrove(k, x(8400), x(12000), 420, 280, 400, 4121, { layer: 'back' });
		k.lore(x(9400), 'the line', 'Where the grass dies', ['The grass goes yellow, then brown, then grey, over the space of a hundred strides. Past that the ground is ash, and warm through your boots.']);
		k.foe('fireSprite', x(10600), { range: 240, hp: 220 });

		district(x(12000), 'The Ash Road');
		scatter(x(12000), x(21300), 320, ['rock3', 'rock4', 'boulder1'], 60, 150, 4131, { char: true });
		k.foe('imp', x(13600), { range: 240, hp: 320 });
		k.lore(x(15200), 'the pit', 'The lava pit', ['A round pit right beside the road, full to a hand’s breadth from the rim with lava. Now and then it heaves and spits. Pass it on the far side.']);
		k.foe('cinderBeetle', x(17600), { range: 260, hp: 640 });

		district(x(18800), 'The M4 Crossroads');
		k.junction(x(20100), [{ label: 'The West Arc Road (the M5 cairn · the Burn Line)', way: 'South', to: 'Mc_4', point: -1 }, { label: 'The Cinderfrost Notch', way: 'North', to: 'Mc_3', point: 1 }]);
		void bld; void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
