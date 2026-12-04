/* M6–N6 — The Ember Flats (98000 – 120000; walking right = east). Cinder Ridge, row 6.
   Out of Ashford onto the plain at the volcano's foot: grey ash, then black cooled flows, then the first live lava —
   the Glowrun, a river of it with a stone bridge — the sulphur vents, and the miners' camp at the Glasspit. The
   road climbs the last mile onto the volcano's south flank at N6. Runs straight on from the Burnside and into
   the Lava Steps. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, dress, lamp, district, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 98000;
		const x = (u) => X + u;
		k.region('emberflats', X, 'The Ember Flats', 'M6 — N6', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 300, B - 1200, { openStart: true, openEnd: true });
		G([
			[0, -300], [2000, -300], [3400, -340], [4800, -360],
			// the cooled flows: lobes of black rock, each a step up
			[5600, -430], [6400, -440], [7000, -520], [7800, -520],
			// the Glowrun's banks
			[8600, -560], [11000, -580],
			// the vent field
			[11800, -640], [13400, -680],
			// the Glasspit camp
			[14000, -740], [16200, -760],
			// up onto the south flank
			[17200, -880], [18200, -1000], [19000, -1100], [19600, -1200], [22000, -1200]
		]);
		E.rough(x(600), x(4800), 14, 2201);
		E.rough(x(11600), x(13600), 18, 2202);
		E.rough(x(16400), x(19400), 22, 2203);
		E.material(x(0), x(22000), M.ash);
		E.material(x(5400), x(8200), M.basalt);
		E.material(x(11600), x(13600), M.basalt);
		E.material(x(16400), x(22000), M.basalt);
		E.rockBody(x(5000), x(22000));
		E.zone(x(0), x(3000), 'scorch', 0, 0);
		E.zone(x(3000), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.7);
		k.smog(x(11000), x(14000), 0.35);      // the vent field
		k.heat(x(4800), x(22000), 0.6, 1200);
		C.lavaPool(k, X, 9200, 900, 140, { bridge: true, flow: 18 });
		for (const u of [11900, 12700, 13300]) C.vent(k, X, u);

		/* ------------------------------------------------------------ out of Ashford */
		district(x(600), 'East of Ashford');
		C.charGrove(k, x(600), x(4400), 420, 300, 420, 2211, { layer: 'back' });
		k.foe('fireSprite', x(3200), { range: 240, hp: 140 });

		/* ------------------------------------------------------------ the cooled flows */
		district(x(5200), 'The Cooled Flows');
		for (const [u, h] of [[5700, 120], [6800, 150], [7500, 110]]) bush('boulder0', x(u), h, { sink: 18, char: true });
		k.lore(x(6000), 'the black rock', 'The cooled flows', ['The ground here was lava not long ago. It cooled into ropes and folds, black and glassy, still warm through your boots. Here and there a crack glows.']);
		k.foe('cinderBeetle', x(7200), { range: 240, hp: 420 });

		/* ------------------------------------------------------------ the Glowrun */
		district(x(8600), 'The Glowrun');
		k.lore(x(8900), 'the bridge', 'The Glowrun bridge', ['A river of lava runs down from the ridge, crusting and cracking as it goes. The miners laid a bridge of stone slabs on iron trestles over it. The slabs are hot. Walk quickly.']);
		k.loot('glowrun-cache', x(10600), 'On the far bank, a miner’s tin wedged into the rock: two draughts, cold to the touch, and a note — "for the walk back".', 'cool_draught', { extra: ['cool_draught'], where: 'the tin' });

		/* ------------------------------------------------------------ the vent field */
		district(x(11600), 'The Vent Field');
		k.lore(x(12300), 'the vents', 'Sulphur vents', ['Cracks crusted yellow, breathing out steam that stinks of rotten eggs. The ground hums. Don’t stand over them long.']);
		k.loot('vent-crust', x(12950), 'You scrape a crust of sulphur from the lip of a vent, holding your breath.', 'sulphur', { where: 'the vent', icon: '🟡' });
		k.foe('imp', x(12500), { range: 260, hp: 220 });

		/* ------------------------------------------------------------ the Glasspit camp */
		district(x(13900), 'The Glasspit');
		bld('mineMouth', x(14500), { w: 300, h: 260, seed: 2231 }, { key: 'gp-mine' });
		house(x(15300), { w: 380, floors: 1, fh: 210, roof: 'slate', wall: 'stone', frame: false, seed: 2232, sign: { side: 1, icon: 'gem' } },
			{ id: 'glasspit-store', label: 'The Glass-Cutters’ Store', room: 'glasspit-store', kind: 'works' });
		road('tent', x(16000), 160);
		road('crates', x(14950), 100); road('sacks', x(15000), 70); road('cart', x(16300), 130);
		lamp(x(15200));
		k.shade(x(14300), x(16400));
		k.npc({ id: 'glasspit_boss', name: 'Forewoman Hessa', x: x(15500), room: 'glasspit-store', floor: 0, minX: x(15400), maxX: x(15600), icon: '⛏️', sprite: 'black-smith', hubShop: 'miners',
			getDialogue() {
				const L = (a) => k.talk('Forewoman Hessa', '⛏️', a);
				if (F.flag('task_ashford_relics') && !F.flag('ashford_ledger')) {
					F.setFlag('ashford_ledger');
					return L(['Ashford’s ledger? Aye, we carried it out of the fire ourselves. Kept it dry in the strongbox. Here — take it back to them, with our respects.', '(The Ashford ledger — found.)']);
				}
				return L(['Obsidian, sulphur, the odd bit of vent glass if the mountain’s generous. We cut it, Ashford sells it, EmberFall pays for it.', 'Heat’s the danger, not the mountain. Drink before you feel it, stand in the shade, and if you’ve frost in your fingers, use it.']);
			} });
		W.walkers.push({ x: x(14800), minX: x(14200), maxX: x(16200), speed: 0.3, sprite: 'black-smith', name: 'Glass-cutter' });

		/* ------------------------------------------------------------ the south flank, N6 */
		district(x(16800), 'The South Flank');
		scatter(x(16800), x(21300), 260, ['rock3', 'rock4', 'boulder1'], 60, 150, 2241, { char: true });
		k.foe('emberMage', x(18200), { range: 200, hp: 220 });
		k.junction(x(20000), [{ label: 'The Crater Road', way: 'North', to: 'Nc_s', point: 1 }]);
		k.lore(x(20650), 'the flank', 'The volcano’s foot', ['North, the slope goes up and up into smoke: the Crater Road climbs to the rim. East, the black steps of the old flows lead down toward the Iron Marches.']);
		void dress; void smoke;
	});
})(typeof window !== 'undefined' ? window : globalThis);
