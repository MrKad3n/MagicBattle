/* N6–O6 — The Lava Steps (120000 – 142000; walking right = east). Cinder Ridge, row 6.
   East from the volcano's south flank down a staircase of old lava flows: the great flow that runs from N6 toward
   O5 (crossed on its own crust, with a live channel to bridge), the obsidian quarry at the Black Stair, a cold
   spring that comes down from the Iron Marches, and the foot of those mountains at O6, where the road ends.
   Runs straight on from the Ember Flats. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, scatter, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 120000;
		const x = (u) => X + u;
		k.region('lavasteps', X, 'The Lava Steps', 'N6 — O6', { openStart: true });
		const G = C.G(k, X);
		k.ends(X, B - 1200, B - 700, { openStart: true });
		G([
			[0, -1200], [1800, -1200],
			// down the steps of the old flows
			[2600, -1120], [3400, -1100], [4000, -1020], [5000, -1000], [5600, -930], [6600, -920],
			// the great flow: a broad crusted lobe with a live channel down its middle
			[7200, -900], [10400, -900],
			// the Black Stair quarry
			[11000, -860], [11600, -840], [12200, -800], [14000, -790],
			// the cold spring
			[14800, -760], [16600, -750],
			// O6: the foot of the Iron Marches
			[17400, -720], [19000, -700], [21380, -700]
		]);
		E.rough(x(2400), x(6800), 20, 2301);
		E.rough(x(10800), x(14200), 18, 2302);
		E.material(x(0), x(22000), M.basalt);
		E.material(x(14600), x(17000), M.ash);
		E.material(x(17000), x(22000), M.rock);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(16000), 'ember', 0, 0);
		E.zone(x(16000), x(22000), 'scorch', 0, 0);
		k.ash(x(0), x(17000), 0.7);
		k.heat(x(0), x(15000), 0.6, 900);
		C.lavaPool(k, X, 8300, 700, 130, { bridge: true, flow: -14 });
		C.vent(k, X, 6100);
		// the Iron Marches rising ahead (east)
		global.EmberfallMountains.range(W, { xa: x(17000), ya: B - 4000, reach: 20000, px: 0.35, seed: 811, haze: 0.08, h0: 0.46, hs: 0.42, snow: false, tone: [92, 88, 92], hazeCol: '160,140,130',
			peaks: [[-6500, 300, 900, 900], [-4200, 420, 900, 900], [-2000, 520, 900, 900], [0, 640, 900, 800], [2200, 560, 900, 1000], [4400, 480, 1000, 1000], [6600, 380, 1000, 1000]] });

		/* ------------------------------------------------------------ the steps */
		district(x(600), 'The Lava Steps');
		k.lore(x(1500), 'the steps', 'The Lava Steps', ['Each flow that came down the mountain stopped a little short of the last, and the road goes down them like a stair, step after black step.']);
		scatter(x(2000), x(7000), 300, ['rock3', 'rock4', 'boulder1'], 60, 140, 2311, { char: true });
		k.foe('fireSprite', x(3900), { range: 240, hp: 140 });

		/* ------------------------------------------------------------ the great flow */
		district(x(7000), 'The Great Flow');
		k.lore(x(7600), 'the crust', 'The great flow', ['A whole lobe of the mountain’s blood, crusted over black. Down its middle a channel still runs bright. The miners’ bridge crosses it; everyone runs.']);
		k.foe('cinderBeetle', x(10000), { range: 260, hp: 420 });

		/* ------------------------------------------------------------ the Black Stair quarry */
		district(x(10800), 'The Black Stair');
		bld('mineMouth', x(11500), { w: 280, h: 240, seed: 2321 }, { key: 'bs-mine' });
		house(x(12300), { w: 340, floors: 1, fh: 200, roof: 'slate', wall: 'stone', frame: false, seed: 2322 }, { id: 'quarry-hut', label: 'The quarry hut', room: 'quarry-hut', kind: 'works' });
		road('crates', x(12000), 100); road('cart', x(13100), 130);
		k.shade(x(11200), x(13400));
		k.npc({ id: 'quarryman', name: 'Pell the Cutter', x: x(12450), room: 'quarry-hut', floor: 0, minX: x(12350), maxX: x(12550), icon: '🖤', sprite: 'merchant',
			getDialogue() { return k.talk('Pell the Cutter', '🖤', ['Obsidian splits clean if you strike it cold. The trick is finding any of it cold.', 'Spring’s down the road east. Best water you’ll ever drink, and it comes off the Marches like ice.']); } });
		k.loot('quarry-glass', x(13600), 'A seam in the quarry face, banded red and gold. You work a piece of it free: vent glass.', 'vent_glass', { where: 'the seam', icon: '🔥' });
		W.walkers.push({ x: x(12800), minX: x(11400), maxX: x(13800), speed: 0.3, sprite: 'black-smith', name: 'Quarryman' });

		/* ------------------------------------------------------------ the cold spring */
		district(x(14600), 'Marchwater Spring');
		C.stream(k, X, 15300, 320, 80, { flow: 0.6 });
		k.lore(x(15000), 'the spring', 'Marchwater Spring', ['Water comes down out of the Iron Marches cold enough to make your teeth ache, and pools in a basin of black rock. Stand in it and the heat runs out of you.']);
		bush('reeds0', x(16000), 110);

		/* ------------------------------------------------------------ O6 */
		district(x(17200), 'Under the Iron Marches');
		scatter(x(17200), x(21200), 280, ['rock0', 'rock1', 'boulder1'], 60, 160, 2331);
		k.junction(x(20100), [{ label: 'The Obsidian Run', way: 'North', to: 'Oc_s', point: 1 }]);
		k.lore(x(20900), 'the mountains', 'The Iron Marches', ['The road ends against the grey mountains of the Iron Marches. Somewhere beyond them, people say, is the Iron Forge. Not this year.']);
		void bush; void lamp; void F;
	});
})(typeof window !== 'undefined' ? window : globalThis);
